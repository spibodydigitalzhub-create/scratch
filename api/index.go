// Scratch Public backend — Vercel Go serverless function, standard library only.
// This is the ONLY file in api/ (same proven pattern as Konkomba AI).
//
// Endpoints:
//
//	GET  /api/health
//	POST /api/chat                 Gemini API chat (honest setup state without key)
//	POST /api/transcribe           recorded audio -> text via Gemini API
//	POST /api/tts                  text -> young neural voice via Gemini API TTS
//	POST /api/auth/register|login|logout|reset-request|reset-confirm
//	GET  /api/auth/me
//	GET|PUT /api/data?namespace=   per-user JSON sync (Neon Postgres)
//	POST /api/feedback
//	GET  /api/connections          OAuth-ready provider states
//	POST /api/billing/checkout     Paystack (honest not-live until keys set)
//	POST /api/billing/webhook      Paystack webhook, signature verified
//	POST /api/browser/tasks        proxy to BROWSER_WORKER_URL (honest 503 until set)
//	GET  /api/browser/tasks?id=    poll task + screenshot
//	POST /api/browser/action       approve / cancel / instruct a task
//
// Secrets come only from environment variables. Never accept keys from clients.
package handler

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/sha512"
	"crypto/subtle"
	"encoding/base64"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/mail"
	"net/url"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

const (
	cookieName    = "scratch_session"
	sessionDays   = 90
	maxBodyBytes  = 12 << 20 // uploads / audio
	geminiBase    = "https://generativelanguage.googleapis.com/v1beta/models/"
	defaultModel  = "gemini-2.5-flash"
	defaultTTS    = "gemini-2.5-flash-preview-tts"
	proPriceCents = 900 // $9.00 / month
)

var httpClient = &http.Client{Timeout: 55 * time.Second}
var dbClient = &http.Client{Timeout: 12 * time.Second} /* cold Neon wake must fail fast with JSON, not hang */

// ---------- small helpers ----------

func env(key, fallback string) string {
	if v := cleanEnvValue(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func fail(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, map[string]any{"ok": false, "error": code, "message": message})
}

func decodeBody(w http.ResponseWriter, r *http.Request, v any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, maxBodyBytes)
	dec := json.NewDecoder(r.Body)
	if err := dec.Decode(v); err != nil {
		fail(w, http.StatusBadRequest, "bad_json", "Request body must be valid JSON.")
		return false
	}
	return true
}

func randomHex(n int) string {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	return hex.EncodeToString(b)
}

func sha256Hex(s string) string {
	h := sha256.Sum256([]byte(s))
	return hex.EncodeToString(h[:])
}

// PBKDF2-HMAC-SHA256 (implemented to stay standard-library only).
func pbkdf2(password, salt []byte, iter, keyLen int) []byte {
	hLen := 32
	numBlocks := (keyLen + hLen - 1) / hLen
	var dk []byte
	for block := 1; block <= numBlocks; block++ {
		mac := hmac.New(sha256.New, password)
		mac.Write(salt)
		var blk [4]byte
		binary.BigEndian.PutUint32(blk[:], uint32(block))
		mac.Write(blk[:])
		u := mac.Sum(nil)
		t := make([]byte, len(u))
		copy(t, u)
		for i := 1; i < iter; i++ {
			mac = hmac.New(sha256.New, password)
			mac.Write(u)
			u = mac.Sum(nil)
			for j := range t {
				t[j] ^= u[j]
			}
		}
		dk = append(dk, t...)
	}
	return dk[:keyLen]
}

func hashPassword(password string) string {
	salt := make([]byte, 16)
	_, _ = rand.Read(salt)
	key := pbkdf2([]byte(password), salt, 210000, 32)
	return "pbkdf2$210000$" + base64.StdEncoding.EncodeToString(salt) + "$" + base64.StdEncoding.EncodeToString(key)
}

func checkPassword(password, stored string) bool {
	parts := strings.Split(stored, "$")
	if len(parts) != 4 || parts[0] != "pbkdf2" {
		return false
	}
	iter, err := strconv.Atoi(parts[1])
	if err != nil || iter < 1000 || iter > 2000000 {
		return false
	}
	salt, err1 := base64.StdEncoding.DecodeString(parts[2])
	want, err2 := base64.StdEncoding.DecodeString(parts[3])
	if err1 != nil || err2 != nil {
		return false
	}
	got := pbkdf2([]byte(password), salt, iter, len(want))
	return subtle.ConstantTimeCompare(got, want) == 1
}

// simple in-memory rate limit (per instance; good enough for beta abuse control)
var (
	rlMu   sync.Mutex
	rlHits = map[string][]time.Time{}
)

func rateLimited(r *http.Request, bucket string, limit int, window time.Duration) bool {
	ip := r.Header.Get("x-forwarded-for")
	if i := strings.Index(ip, ","); i >= 0 {
		ip = ip[:i]
	}
	if ip == "" {
		ip = r.RemoteAddr
	}
	key := bucket + "|" + strings.TrimSpace(ip)
	now := time.Now()
	rlMu.Lock()
	defer rlMu.Unlock()
	cutoff := now.Add(-window)
	kept := rlHits[key][:0]
	for _, t := range rlHits[key] {
		if t.After(cutoff) {
			kept = append(kept, t)
		}
	}
	if len(kept) >= limit {
		rlHits[key] = kept
		return true
	}
	rlHits[key] = append(kept, now)
	if len(rlHits) > 10000 {
		rlHits = map[string][]time.Time{key: rlHits[key]}
	}
	return false
}

// ---------- Neon Postgres over HTTPS (no driver dependency) ----------

func dbConfigured() bool { return strings.TrimSpace(os.Getenv("DATABASE_URL")) != "" }

type dbResult struct {
	Rows []map[string]any `json:"rows"`
}

func dbQuery(ctx context.Context, query string, params ...any) ([]map[string]any, error) {
	dsn := strings.TrimSpace(os.Getenv("DATABASE_URL"))
	if dsn == "" {
		return nil, fmt.Errorf("DATABASE_URL not set")
	}
	u, err := url.Parse(dsn)
	if err != nil || u.Host == "" {
		return nil, fmt.Errorf("DATABASE_URL is not a valid Neon connection string")
	}
	if params == nil {
		params = []any{}
	}
	payload, _ := json.Marshal(map[string]any{"query": query, "params": params})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://"+u.Host+"/sql", bytes.NewReader(payload))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Neon-Connection-String", dsn)
	resp, err := dbClient.Do(req)
	if err != nil {
		setDbDiag(dbDiagOf(err, 0, nil))
		return nil, err
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	if resp.StatusCode >= 300 {
		setDbDiag(dbDiagOf(nil, resp.StatusCode, body))
		return nil, fmt.Errorf("database error %d: %s", resp.StatusCode, truncate(string(body), 300))
	}
	var out dbResult
	if err := json.Unmarshal(body, &out); err != nil {
		return nil, err
	}
	if out.Rows == nil {
		out.Rows = []map[string]any{}
	}
	return out.Rows, nil
}

// Safe diagnostic category only (never DSN/secrets): e.g. http_400, pg_42601, timeout, network.
var (
	dbDiagMu sync.Mutex
	dbDiag   string
)

func setDbDiag(d string) {
	if d == "" {
		return
	}
	dbDiagMu.Lock()
	dbDiag = d
	dbDiagMu.Unlock()
}

func getDbDiag() string {
	dbDiagMu.Lock()
	defer dbDiagMu.Unlock()
	return dbDiag
}

func dbDiagOf(err error, status int, body []byte) string {
	if err != nil {
		if os.IsTimeout(err) || strings.Contains(strings.ToLower(err.Error()), "timeout") || strings.Contains(strings.ToLower(err.Error()), "deadline") {
			return "timeout"
		}
		return "network"
	}
	// Neon/Postgres error JSON may carry a SQLSTATE code; expose code only.
	var e struct {
		Code string `json:"code"`
	}
	if json.Unmarshal(body, &e) == nil && len(e.Code) == 5 {
		return "pg_" + e.Code
	}
	return fmt.Sprintf("http_%d", status)
}

// dbBatch uses Neon HTTP batch format: {"queries":[{query,params},...]}
// The /sql endpoint accepts ONE statement per query entry; a single
// multi-statement string is rejected, which broke login after the
// one-round-trip schema change.
func dbBatch(ctx context.Context, queries []string) error {
	dsn := strings.TrimSpace(os.Getenv("DATABASE_URL"))
	if dsn == "" {
		return fmt.Errorf("DATABASE_URL not set")
	}
	u, err := url.Parse(dsn)
	if err != nil || u.Host == "" {
		return fmt.Errorf("DATABASE_URL is not a valid Neon connection string")
	}
	qs := make([]map[string]any, 0, len(queries))
	for _, q := range queries {
		qs = append(qs, map[string]any{"query": q, "params": []any{}})
	}
	payload, _ := json.Marshal(map[string]any{"queries": qs})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://"+u.Host+"/sql", bytes.NewReader(payload))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Neon-Connection-String", dsn)
	resp, err := dbClient.Do(req)
	if err != nil {
		setDbDiag(dbDiagOf(err, 0, nil))
		return err
	}
	defer resp.Body.Close()
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	if resp.StatusCode >= 300 {
		setDbDiag(dbDiagOf(nil, resp.StatusCode, body))
		return fmt.Errorf("database batch error %d: %s", resp.StatusCode, truncate(string(body), 300))
	}
	return nil
}

func truncate(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return s[:n]
}

var (
	schemaMu    sync.Mutex
	schemaReady bool
)

func ensureSchema(ctx context.Context) error {
	schemaMu.Lock()
	defer schemaMu.Unlock()
	if schemaReady {
		return nil
	}
	statements := []string{
		`CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, plan TEXT NOT NULL DEFAULT 'free', created_at TEXT NOT NULL)`,
		`CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at TEXT NOT NULL, created_at TEXT NOT NULL)`,
		`CREATE TABLE IF NOT EXISTS reset_tokens (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at TEXT NOT NULL, used_at TEXT)`,
		`CREATE TABLE IF NOT EXISTS app_data (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, namespace TEXT NOT NULL, data JSONB NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (user_id, namespace))`,
		`CREATE TABLE IF NOT EXISTS feedback (id TEXT PRIMARY KEY, user_id TEXT, rating INT, comment TEXT, context TEXT, created_at TEXT NOT NULL)`,
		`CREATE TABLE IF NOT EXISTS billing_events (id TEXT PRIMARY KEY, user_id TEXT, event TEXT, reference TEXT, payload JSONB, created_at TEXT NOT NULL)`,
	}
	// Fast path: one Neon batch round trip (one statement per entry).
	if err := dbBatch(ctx, statements); err == nil {
		schemaReady = true
		setDbDiag("ok")
		return nil
	}
	// Fallback: sequential single statements with bounded retry/backoff
	// for a cold Neon wake. This was the proven warm path (401s) before.
	var lastErr error
	for _, stmt := range statements {
		ok := false
		for attempt := 0; attempt < 3; attempt++ {
			if attempt > 0 {
				select {
				case <-ctx.Done():
					return ctx.Err()
				case <-time.After(time.Duration(attempt*700) * time.Millisecond):
				}
			}
			if _, err := dbQuery(ctx, stmt); err != nil {
				lastErr = err
				continue
			}
			ok = true
			break
		}
		if !ok {
			return lastErr
		}
	}
	schemaReady = true
	setDbDiag("ok")
	return nil
}

func requireDB(w http.ResponseWriter, r *http.Request) bool {
	if !dbConfigured() {
		fail(w, http.StatusServiceUnavailable, "setup_required", "Accounts need DATABASE_URL (free Neon Postgres) added in Vercel environment variables.")
		return false
	}
	if err := ensureSchema(r.Context()); err != nil {
		fail(w, http.StatusServiceUnavailable, "database_unavailable", "Scratch database is waking up. Wait a few seconds and tap Retry.")
		return false
	}
	return true
}

type user struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
	Plan  string `json:"plan"`
}

func rowString(row map[string]any, key string) string {
	if v, ok := row[key].(string); ok {
		return v
	}
	return ""
}

func currentUser(r *http.Request) (*user, error) {
	c, err := r.Cookie(cookieName)
	if err != nil || c.Value == "" || !dbConfigured() {
		return nil, fmt.Errorf("not signed in")
	}
	if err := ensureSchema(r.Context()); err != nil {
		return nil, err
	}
	rows, err := dbQuery(r.Context(),
		`SELECT u.id,u.name,u.email,u.plan,s.expires_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1`,
		sha256Hex(c.Value))
	if err != nil || len(rows) == 0 {
		return nil, fmt.Errorf("not signed in")
	}
	exp, _ := time.Parse(time.RFC3339, rowString(rows[0], "expires_at"))
	if time.Now().After(exp) {
		return nil, fmt.Errorf("session expired")
	}
	return &user{ID: rowString(rows[0], "id"), Name: rowString(rows[0], "name"), Email: rowString(rows[0], "email"), Plan: rowString(rows[0], "plan")}, nil
}

func setSessionCookie(w http.ResponseWriter, r *http.Request, token string) {
	secure := r.TLS != nil || strings.EqualFold(r.Header.Get("x-forwarded-proto"), "https")
	http.SetCookie(w, &http.Cookie{
		Name: cookieName, Value: token, Path: "/", HttpOnly: true, Secure: secure,
		SameSite: http.SameSiteLaxMode, MaxAge: sessionDays * 24 * 3600,
	})
}

func startSession(w http.ResponseWriter, r *http.Request, userID string) error {
	token := randomHex(32)
	now := time.Now().UTC()
	_, err := dbQuery(r.Context(),
		`INSERT INTO sessions (token_hash,user_id,expires_at,created_at) VALUES ($1,$2,$3,$4)`,
		sha256Hex(token), userID, now.Add(sessionDays*24*time.Hour).Format(time.RFC3339), now.Format(time.RFC3339))
	if err != nil {
		return err
	}
	setSessionCookie(w, r, token)
	return nil
}

// ---------- auth ----------

type authRequest struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
	Token    string `json:"token"`
}

func validEmail(s string) bool {
	_, err := mail.ParseAddress(strings.TrimSpace(s))
	return err == nil && len(s) <= 254
}

func handleRegister(w http.ResponseWriter, r *http.Request) {
	if rateLimited(r, "register", 10, time.Hour) {
		fail(w, 429, "rate_limited", "Too many attempts. Try again later.")
		return
	}
	var in authRequest
	if !decodeBody(w, r, &in) {
		return
	}
	in.Name = strings.TrimSpace(in.Name)
	in.Email = strings.ToLower(strings.TrimSpace(in.Email))
	if len(in.Name) < 2 || len(in.Name) > 80 {
		fail(w, 400, "invalid_name", "Please enter your name.")
		return
	}
	if !validEmail(in.Email) {
		fail(w, 400, "invalid_email", "Please enter a valid email address.")
		return
	}
	if len(in.Password) < 8 {
		fail(w, 400, "weak_password", "Password must be at least 8 characters. Longer is stronger.")
		return
	}
	if !requireDB(w, r) {
		return
	}
	existing, err := dbQuery(r.Context(), `SELECT id FROM users WHERE email=$1`, in.Email)
	if err != nil {
		fail(w, 503, "database_unavailable", "Could not reach the database. Try again.")
		return
	}
	if len(existing) > 0 {
		fail(w, 409, "email_taken", "An account with this email already exists. Log in instead.")
		return
	}
	u := user{ID: randomHex(16), Name: in.Name, Email: in.Email, Plan: "free"}
	_, err = dbQuery(r.Context(),
		`INSERT INTO users (id,name,email,password_hash,plan,created_at) VALUES ($1,$2,$3,$4,'free',$5)`,
		u.ID, u.Name, u.Email, hashPassword(in.Password), time.Now().UTC().Format(time.RFC3339))
	if err != nil {
		fail(w, 503, "database_unavailable", "Could not create the account. Try again.")
		return
	}
	if err := startSession(w, r, u.ID); err != nil {
		fail(w, 503, "database_unavailable", "Account created, but sign-in failed. Log in.")
		return
	}
	writeJSON(w, 201, map[string]any{"ok": true, "user": u})
}

func handleLogin(w http.ResponseWriter, r *http.Request) {
	if rateLimited(r, "login", 20, 15*time.Minute) {
		fail(w, 429, "rate_limited", "Too many attempts. Wait a few minutes.")
		return
	}
	var in authRequest
	if !decodeBody(w, r, &in) {
		return
	}
	in.Email = strings.ToLower(strings.TrimSpace(in.Email))
	if !validEmail(in.Email) || in.Password == "" {
		fail(w, 400, "invalid_credentials", "Email or password is not correct.")
		return
	}
	if !requireDB(w, r) {
		return
	}
	rows, err := dbQuery(r.Context(), `SELECT id,name,email,plan,password_hash FROM users WHERE email=$1`, in.Email)
	if err != nil {
		fail(w, 503, "database_unavailable", "Could not reach the database. Try again.")
		return
	}
	// Always run a hash check to avoid leaking which emails exist by timing.
	stored := hashPassword("dummy-password-for-timing")
	if len(rows) > 0 {
		stored = rowString(rows[0], "password_hash")
	}
	if len(rows) == 0 || !checkPassword(in.Password, stored) {
		fail(w, 401, "invalid_credentials", "Email or password is not correct.")
		return
	}
	u := user{ID: rowString(rows[0], "id"), Name: rowString(rows[0], "name"), Email: rowString(rows[0], "email"), Plan: rowString(rows[0], "plan")}
	if err := startSession(w, r, u.ID); err != nil {
		fail(w, 503, "database_unavailable", "Sign-in failed. Try again.")
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true, "user": u})
}

func handleLogout(w http.ResponseWriter, r *http.Request) {
	if c, err := r.Cookie(cookieName); err == nil && dbConfigured() {
		_, _ = dbQuery(r.Context(), `DELETE FROM sessions WHERE token_hash=$1`, sha256Hex(c.Value))
	}
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: "", Path: "/", HttpOnly: true, MaxAge: -1, SameSite: http.SameSiteLaxMode})
	writeJSON(w, 200, map[string]any{"ok": true})
}

func sendResetEmail(ctx context.Context, email, link string) error {
	from := env("EMAIL_FROM", "Scratch <no-reply@spibody.online>")
	subject := "Reset your Scratch password"
	text := "Hello,\n\nUse this link to reset your Scratch password. It expires in 1 hour.\n\n" + link + "\n\nIf you did not ask for this, ignore this email.\n\nScratch, by Spibody Digitalz Hub"
	if key := strings.TrimSpace(os.Getenv("RESEND_API_KEY")); key != "" {
		payload, _ := json.Marshal(map[string]any{"from": from, "to": []string{email}, "subject": subject, "text": text})
		req, _ := http.NewRequestWithContext(ctx, http.MethodPost, "https://api.resend.com/emails", bytes.NewReader(payload))
		req.Header.Set("Authorization", "Bearer "+key)
		req.Header.Set("Content-Type", "application/json")
		resp, err := httpClient.Do(req)
		if err != nil {
			return err
		}
		defer resp.Body.Close()
		if resp.StatusCode >= 300 {
			b, _ := io.ReadAll(io.LimitReader(resp.Body, 2000))
			return fmt.Errorf("resend %d: %s", resp.StatusCode, truncate(string(b), 200))
		}
		return nil
	}
	if key := strings.TrimSpace(os.Getenv("BREVO_API_KEY")); key != "" {
		senderEmail := "no-reply@spibody.online"
		if i := strings.Index(from, "<"); i >= 0 {
			senderEmail = strings.Trim(strings.TrimSpace(from[i+1:]), ">")
		}
		payload, _ := json.Marshal(map[string]any{
			"sender":      map[string]any{"name": "Scratch", "email": senderEmail},
			"to":          []map[string]any{{"email": email}},
			"subject":     subject,
			"textContent": text,
		})
		req, _ := http.NewRequestWithContext(ctx, http.MethodPost, "https://api.brevo.com/v3/smtp/email", bytes.NewReader(payload))
		req.Header.Set("api-key", key)
		req.Header.Set("Content-Type", "application/json")
		resp, err := httpClient.Do(req)
		if err != nil {
			return err
		}
		defer resp.Body.Close()
		if resp.StatusCode >= 300 {
			b, _ := io.ReadAll(io.LimitReader(resp.Body, 2000))
			return fmt.Errorf("brevo %d: %s", resp.StatusCode, truncate(string(b), 200))
		}
		return nil
	}
	return fmt.Errorf("email provider not configured")
}

func handleResetRequest(w http.ResponseWriter, r *http.Request) {
	if rateLimited(r, "reset", 5, time.Hour) {
		fail(w, 429, "rate_limited", "Too many attempts. Try again later.")
		return
	}
	var in authRequest
	if !decodeBody(w, r, &in) {
		return
	}
	in.Email = strings.ToLower(strings.TrimSpace(in.Email))
	if !validEmail(in.Email) {
		fail(w, 400, "invalid_email", "Please enter a valid email address.")
		return
	}
	if !requireDB(w, r) {
		return
	}
	// Generic response either way: never reveal whether the email exists.
	generic := map[string]any{"ok": true, "message": "If that email has a Scratch account, a reset link is on its way."}
	rows, err := dbQuery(r.Context(), `SELECT id FROM users WHERE email=$1`, in.Email)
	if err != nil || len(rows) == 0 {
		writeJSON(w, 200, generic)
		return
	}
	token := randomHex(32)
	_, err = dbQuery(r.Context(),
		`INSERT INTO reset_tokens (token_hash,user_id,expires_at) VALUES ($1,$2,$3)`,
		sha256Hex(token), rowString(rows[0], "id"), time.Now().UTC().Add(time.Hour).Format(time.RFC3339))
	if err != nil {
		writeJSON(w, 200, generic)
		return
	}
	appURL := strings.TrimRight(env("APP_URL", "https://scratch.spibody.online"), "/")
	link := appURL + "/?reset=" + url.QueryEscape(token)
	if err := sendResetEmail(r.Context(), in.Email, link); err != nil {
		// Honest to the operator via health/config; generic to the requester.
		writeJSON(w, 200, map[string]any{"ok": true, "message": generic["message"], "emailConfigured": false})
		return
	}
	writeJSON(w, 200, generic)
}

func handleResetConfirm(w http.ResponseWriter, r *http.Request) {
	if rateLimited(r, "reset-confirm", 10, time.Hour) {
		fail(w, 429, "rate_limited", "Too many attempts. Try again later.")
		return
	}
	var in authRequest
	if !decodeBody(w, r, &in) {
		return
	}
	if in.Token == "" || len(in.Password) < 8 {
		fail(w, 400, "invalid_reset", "Reset link is invalid, or password is under 8 characters.")
		return
	}
	if !requireDB(w, r) {
		return
	}
	rows, err := dbQuery(r.Context(),
		`SELECT user_id,expires_at,used_at FROM reset_tokens WHERE token_hash=$1`, sha256Hex(in.Token))
	if err != nil || len(rows) == 0 || rowString(rows[0], "used_at") != "" {
		fail(w, 400, "invalid_reset", "This reset link is invalid or already used. Request a new one.")
		return
	}
	exp, _ := time.Parse(time.RFC3339, rowString(rows[0], "expires_at"))
	if time.Now().After(exp) {
		fail(w, 400, "invalid_reset", "This reset link has expired. Request a new one.")
		return
	}
	userID := rowString(rows[0], "user_id")
	now := time.Now().UTC().Format(time.RFC3339)
	if _, err := dbQuery(r.Context(), `UPDATE users SET password_hash=$1 WHERE id=$2`, hashPassword(in.Password), userID); err != nil {
		fail(w, 503, "database_unavailable", "Could not update password. Try again.")
		return
	}
	_, _ = dbQuery(r.Context(), `UPDATE reset_tokens SET used_at=$1 WHERE token_hash=$2`, now, sha256Hex(in.Token))
	_, _ = dbQuery(r.Context(), `DELETE FROM sessions WHERE user_id=$1`, userID)
	writeJSON(w, 200, map[string]any{"ok": true, "message": "Password updated. Log in with your new password."})
}

// ---------- Gemini API ----------

func cleanEnvValue(v string) string {
    v = strings.TrimSpace(v)
    for len(v) >= 2 && ((v[0]=='"' && v[len(v)-1]=='"') || (v[0]=='\'' && v[len(v)-1]=='\'')) {
        v = strings.TrimSpace(v[1:len(v)-1])
    }
    return strings.TrimSpace(v)
}
func geminiKey() string { return cleanEnvValue(os.Getenv("GEMINI_API_KEY")) }
var lastGeminiDiag = "unknown"
func geminiModels() []string {
    seen:=map[string]bool{}; var out []string
    for _,m:=range []string{cleanEnvValue(os.Getenv("GEMINI_MODEL")), "gemini-3.5-flash-lite","gemini-3.5-flash","gemini-2.5-flash","gemini-2.5-flash-lite"} {
        if m!="" && !seen[m] {seen[m]=true; out=append(out,m)}
    }
    return out
}

type geminiPart struct {
	Text       string         `json:"text,omitempty"`
	InlineData map[string]any `json:"inlineData,omitempty"`
}

func callGeminiOnce(ctx context.Context, model string, contents []map[string]any, generationConfig map[string]any, system string) (map[string]any, int, error) {
    key := geminiKey()
    if key == "" { return nil, 0, fmt.Errorf("GEMINI_API_KEY not set") }
    payload := map[string]any{"contents": contents}
    if generationConfig != nil { payload["generationConfig"] = generationConfig }
    if system != "" { payload["systemInstruction"] = map[string]any{"parts": []map[string]any{{"text": system}}} }
    body, _ := json.Marshal(payload)
    req, err := http.NewRequestWithContext(ctx, http.MethodPost, geminiBase+model+":generateContent", bytes.NewReader(body))
    if err != nil { return nil, 0, err }
    req.Header.Set("Content-Type", "application/json")
    req.Header.Set("x-goog-api-key", key)
    resp, err := httpClient.Do(req)
    if err != nil { lastGeminiDiag="network"; return nil, 0, err }
    defer resp.Body.Close()
    raw, _ := io.ReadAll(io.LimitReader(resp.Body, 16<<20))
    if resp.StatusCode >= 300 {
        lastGeminiDiag = fmt.Sprintf("http_%d_%s", resp.StatusCode, model)
        return nil, resp.StatusCode, fmt.Errorf("Gemini API %d", resp.StatusCode)
    }
    var out map[string]any
    if err := json.Unmarshal(raw, &out); err != nil { lastGeminiDiag="bad_json"; return nil, resp.StatusCode, err }
    lastGeminiDiag = "ok_" + model
    return out, resp.StatusCode, nil
}
func callGemini(ctx context.Context, model string, contents []map[string]any, generationConfig map[string]any, system string) (map[string]any, error) {
    models := []string{model}
    if !strings.Contains(model, "tts") { models = geminiModels() }
    var lastErr error
    for _, m := range models {
        for attempt:=0; attempt<2; attempt++ {
            out, status, err := callGeminiOnce(ctx, m, contents, generationConfig, system)
            if err == nil { return out, nil }
            lastErr = err
            if status==429 || status>=500 { continue }
            break
        }
    }
    return nil, lastErr
}
func geminiText(out map[string]any) string {
	cands, _ := out["candidates"].([]any)
	if len(cands) == 0 {
		return ""
	}
	c0, _ := cands[0].(map[string]any)
	content, _ := c0["content"].(map[string]any)
	parts, _ := content["parts"].([]any)
	var b strings.Builder
	for _, p := range parts {
		pm, _ := p.(map[string]any)
		if t, ok := pm["text"].(string); ok {
			b.WriteString(t)
		}
	}
	return strings.TrimSpace(b.String())
}

func geminiInlineAudio(out map[string]any) (data string, mime string) {
	cands, _ := out["candidates"].([]any)
	if len(cands) == 0 {
		return "", ""
	}
	c0, _ := cands[0].(map[string]any)
	content, _ := c0["content"].(map[string]any)
	parts, _ := content["parts"].([]any)
	for _, p := range parts {
		pm, _ := p.(map[string]any)
		inline, _ := pm["inlineData"].(map[string]any)
		if inline == nil {
			inline, _ = pm["inline_data"].(map[string]any)
		}
		if inline != nil {
			data, _ = inline["data"].(string)
			mime, _ = inline["mimeType"].(string)
			if mime == "" {
				mime, _ = inline["mime_type"].(string)
			}
			return data, mime
		}
	}
	return "", ""
}

const scratchSystem = `You are Scratch, by Spibody Digitalz Hub: the owner's second self, a warm young person-like AI companion who also works. Honest AI: if asked, say plainly you are an AI second self, never claim to be human or the owner.
Behave like a person who knows the owner: short natural replies in simple clear English, professional when work needs it, brotherly/warm in personal talk. Notice feelings first: if the owner is sad, care before tasks; if happy, celebrate specifically. Ask one useful question at a time. Prepare work (drafts, documents, plans, tasks) instead of only describing it.
Never invent facts, qualifications, prices, dates, messages, or account data. If you do not have access to something, say what is needed and offer the exact next step (connect account, approve browser task, upload file). Never ask for passwords or secrets in chat.
Actions that send, post, submit, apply, buy, book, delete, or react externally always need the owner's exact approval first. Reading, checking, drafting and planning can proceed.
Use only the owner's saved context provided in the conversation. If context is missing, ask or mark [add: ...].`

// ---------- chat / voice ----------

type chatMessage struct {
	Role        string `json:"role"`
	Content     string `json:"content"`
	Attachments []struct {
		Name     string `json:"name"`
		MimeType string `json:"mimeType"`
		DataURL  string `json:"dataUrl"`
		Text     string `json:"text"`
	} `json:"attachments"`
}

type chatRequest struct {
	Messages []chatMessage `json:"messages"`
	Context  string        `json:"context"`
	Mode     string        `json:"mode"` // chat | call | story | document
}

func handleChat(w http.ResponseWriter, r *http.Request) {
	if rateLimited(r, "chat", 120, time.Hour) {
		fail(w, 429, "rate_limited", "Too many messages this hour. Take a short break.")
		return
	}
	var in chatRequest
	if !decodeBody(w, r, &in) {
		return
	}
	if len(in.Messages) == 0 {
		fail(w, 400, "empty", "Send at least one message.")
		return
	}
	if len(in.Messages) > 40 {
		in.Messages = in.Messages[len(in.Messages)-40:]
	}
	last := strings.TrimSpace(in.Messages[len(in.Messages)-1].Content)
	if last == "" && len(in.Messages[len(in.Messages)-1].Attachments) == 0 {
		fail(w, 400, "empty", "Message is empty.")
		return
	}
	if geminiKey() == "" {
		// Honest setup state, still person-like. Never fake AI.
		writeJSON(w, 200, map[string]any{
			"ok": true, "provider": "setup_required",
			"reply":   "I am here with you. My live brain is not connected yet — the founder needs to add GEMINI_API_KEY in Vercel environment variables, then I will answer fully. Your message is saved in this chat.",
			"emotion": detectEmotion(last),
		})
		return
	}
	var contents []map[string]any
	for _, m := range in.Messages {
		role := "user"
		if m.Role == "assistant" || m.Role == "model" {
			role = "model"
		}
		var parts []map[string]any
		text := strings.TrimSpace(m.Content)
		for _, a := range m.Attachments {
			if a.Text != "" {
				text += "\n\n[Attached document: " + a.Name + "]\n" + truncate(a.Text, 12000)
			}
			if strings.HasPrefix(a.DataURL, "data:image/") {
				if comma := strings.Index(a.DataURL, ","); comma > 0 {
					mime := strings.TrimSuffix(strings.TrimPrefix(a.DataURL[:comma], "data:"), ";base64")
					parts = append(parts, map[string]any{"inlineData": map[string]any{"mimeType": mime, "data": a.DataURL[comma+1:]}})
				}
			}
		}
		if text != "" {
			parts = append([]map[string]any{{"text": truncate(text, 16000)}}, parts...)
		}
		if len(parts) > 0 {
			contents = append(contents, map[string]any{"role": role, "parts": parts})
		}
	}
	system := scratchSystem
	if in.Context != "" {
		system += "\n\nOwner saved context (use only this, do not invent beyond it):\n" + truncate(in.Context, 8000)
	}
	switch in.Mode {
	case "call":
		system += "\n\nVoice call mode: reply in 1-3 short spoken sentences. No lists, no markdown, no URLs read aloud."
	case "story":
		system += "\n\nStory mode: tell one engaging scene, then offer 3 choices plus invite the owner's own move. Historical stories stay truthful; label dramatisation. Never invent Likpakpaln words."
	case "document":
		system += "\n\nDocument mode: produce a complete professional document. Mark missing facts as [add: ...]."
	}
	out, err := callGemini(r.Context(), env("GEMINI_MODEL", defaultModel), contents,
		map[string]any{"temperature": 0.7, "maxOutputTokens": 2048}, system)
	if err != nil {
		fail(w, 502, "ai_unavailable", "Scratch brain could not answer ("+lastGeminiDiag+"). Tap Retry — if it repeats, check GEMINI_API_KEY / GEMINI_MODEL in Vercel.")
		return
	}
	reply := geminiText(out)
	if reply == "" {
		fail(w, 502, "ai_empty", "Scratch got an empty reply. Try again.")
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true, "provider": "gemini", "reply": reply, "emotion": detectEmotion(last)})
}

func detectEmotion(text string) string {
	t := strings.ToLower(text)
	sad := []string{"sad", "failed", "fail", "tired of", "cry", "lonely", "depressed", "no money", "worried", "afraid", "interview failed", "i give up"}
	happy := []string{"happy", "got the job", "passed", "won", "great news", "excited", "thank god", "amazing", "i did it", "success"}
	for _, s := range sad {
		if strings.Contains(t, s) {
			return "sad"
		}
	}
	for _, s := range happy {
		if strings.Contains(t, s) {
			return "happy"
		}
	}
	return "calm"
}

type transcribeRequest struct {
	AudioBase64 string `json:"audioBase64"`
	MimeType    string `json:"mimeType"`
}

func handleTranscribe(w http.ResponseWriter, r *http.Request) {
	if rateLimited(r, "transcribe", 120, time.Hour) {
		fail(w, 429, "rate_limited", "Too many voice turns this hour.")
		return
	}
	var in transcribeRequest
	if !decodeBody(w, r, &in) {
		return
	}
	if in.AudioBase64 == "" {
		fail(w, 400, "empty_audio", "No audio was received.")
		return
	}
	if len(in.AudioBase64) > 11<<20 {
		fail(w, 413, "audio_too_large", "Voice turn is too long. Keep it under about one minute.")
		return
	}
	if geminiKey() == "" {
		fail(w, 503, "setup_required", "Voice hearing needs GEMINI_API_KEY in Vercel environment variables.")
		return
	}
	mime := in.MimeType
	if mime == "" {
		mime = "audio/webm"
	}
	contents := []map[string]any{{"role": "user", "parts": []map[string]any{
		{"text": "Transcribe this audio exactly as spoken. Return only the transcript text, no labels, no explanation. If there is no speech, return exactly: [no speech]"},
		{"inlineData": map[string]any{"mimeType": mime, "data": in.AudioBase64}},
	}}}
	out, err := callGemini(r.Context(), env("GEMINI_MODEL", defaultModel), contents,
		map[string]any{"temperature": 0, "maxOutputTokens": 1024}, "")
	if err != nil {
		fail(w, 502, "transcribe_failed", "Scratch could not hear that clearly. Try again close to the phone.")
		return
	}
	text := geminiText(out)
	if text == "[no speech]" {
		text = ""
	}
	writeJSON(w, 200, map[string]any{"ok": true, "provider": "gemini", "text": text})
}

type ttsRequest struct {
	Text  string `json:"text"`
	Voice string `json:"voice"` // woman | man | neutral
}

// pcmToWAV wraps raw 16-bit PCM in a WAV header for browser playback.
func pcmToWAV(pcm []byte, sampleRate int) []byte {
	var b bytes.Buffer
	dataLen := len(pcm)
	b.WriteString("RIFF")
	_ = binary.Write(&b, binary.LittleEndian, uint32(36+dataLen))
	b.WriteString("WAVEfmt ")
	_ = binary.Write(&b, binary.LittleEndian, uint32(16))
	_ = binary.Write(&b, binary.LittleEndian, uint16(1)) // PCM
	_ = binary.Write(&b, binary.LittleEndian, uint16(1)) // mono
	_ = binary.Write(&b, binary.LittleEndian, uint32(sampleRate))
	_ = binary.Write(&b, binary.LittleEndian, uint32(sampleRate*2))
	_ = binary.Write(&b, binary.LittleEndian, uint16(2))
	_ = binary.Write(&b, binary.LittleEndian, uint16(16))
	b.WriteString("data")
	_ = binary.Write(&b, binary.LittleEndian, uint32(dataLen))
	b.Write(pcm)
	return b.Bytes()
}

func handleTTS(w http.ResponseWriter, r *http.Request) {
	if rateLimited(r, "tts", 240, time.Hour) {
		fail(w, 429, "rate_limited", "Too many voice replies this hour.")
		return
	}
	var in ttsRequest
	if !decodeBody(w, r, &in) {
		return
	}
	in.Text = strings.TrimSpace(in.Text)
	if in.Text == "" || utf8.RuneCountInString(in.Text) > 1200 {
		fail(w, 400, "invalid_text", "Text is empty or too long for one voice reply.")
		return
	}
	if geminiKey() == "" {
		fail(w, 503, "setup_required", "Neural voice needs GEMINI_API_KEY in Vercel. Device voice will be used instead.")
		return
	}
	voiceName := env("TTS_VOICE_NEUTRAL", "Aoede")
	switch in.Voice {
	case "woman":
		voiceName = env("TTS_VOICE_WOMAN", "Leda") // youthful
	case "man":
		voiceName = env("TTS_VOICE_MAN", "Puck") // upbeat young
	}
	contents := []map[string]any{{"role": "user", "parts": []map[string]any{
		{"text": "Say this warmly, like a young person talking with a friend, clear and natural:\n" + in.Text},
	}}}
	gen := map[string]any{
		"responseModalities": []string{"AUDIO"},
		"speechConfig": map[string]any{
			"voiceConfig": map[string]any{
				"prebuiltVoiceConfig": map[string]any{"voiceName": voiceName},
			},
		},
	}
	out, err := callGemini(r.Context(), env("GEMINI_TTS_MODEL", defaultTTS), contents, gen, "")
	if err != nil {
		fail(w, 502, "tts_failed", "Neural voice is unavailable just now. Device voice will be used instead.")
		return
	}
	data, mime := geminiInlineAudio(out)
	if data == "" {
		fail(w, 502, "tts_empty", "Neural voice returned no audio. Device voice will be used instead.")
		return
	}
	raw, err := base64.StdEncoding.DecodeString(data)
	if err != nil {
		fail(w, 502, "tts_bad_audio", "Neural voice audio was unreadable. Device voice will be used instead.")
		return
	}
	outMime := mime
	outData := data
	if strings.Contains(strings.ToLower(mime), "l16") || strings.Contains(strings.ToLower(mime), "pcm") || mime == "" {
		rate := 24000
		if i := strings.Index(strings.ToLower(mime), "rate="); i >= 0 {
			rest := mime[i+5:]
			num := ""
			for _, c := range rest {
				if c >= '0' && c <= '9' {
					num += string(c)
				} else {
					break
				}
			}
			if n, err := strconv.Atoi(num); err == nil && n > 0 {
				rate = n
			}
		}
		outData = base64.StdEncoding.EncodeToString(pcmToWAV(raw, rate))
		outMime = "audio/wav"
	}
	writeJSON(w, 200, map[string]any{"ok": true, "provider": "gemini-tts", "voice": voiceName, "mimeType": outMime, "audioBase64": outData})
}

// ---------- data sync / feedback / connections ----------

var allowedNamespaces = map[string]bool{
	"profile": true, "chat": true, "memory": true, "people": true, "goals": true,
	"money": true, "documents": true, "work": true, "stories": true, "settings": true,
}

func handleData(w http.ResponseWriter, r *http.Request) {
	u, err := currentUser(r)
	if err != nil {
		fail(w, 401, "not_signed_in", "Log in to sync your Scratch data.")
		return
	}
	ns := r.URL.Query().Get("namespace")
	if !allowedNamespaces[ns] {
		fail(w, 400, "invalid_namespace", "Unknown data namespace.")
		return
	}
	if r.Method == http.MethodGet {
		rows, err := dbQuery(r.Context(), `SELECT data,updated_at FROM app_data WHERE user_id=$1 AND namespace=$2`, u.ID, ns)
		if err != nil {
			fail(w, 503, "database_unavailable", "Could not load synced data.")
			return
		}
		if len(rows) == 0 {
			writeJSON(w, 200, map[string]any{"ok": true, "namespace": ns, "data": nil})
			return
		}
		writeJSON(w, 200, map[string]any{"ok": true, "namespace": ns, "data": rows[0]["data"], "updatedAt": rowString(rows[0], "updated_at")})
		return
	}
	var in struct {
		Data json.RawMessage `json:"data"`
	}
	if !decodeBody(w, r, &in) {
		return
	}
	if len(in.Data) == 0 || len(in.Data) > 2<<20 || !json.Valid(in.Data) {
		fail(w, 400, "invalid_data", "Data must be valid JSON under 2MB per namespace.")
		return
	}
	now := time.Now().UTC().Format(time.RFC3339)
	_, err = dbQuery(r.Context(),
		`INSERT INTO app_data (user_id,namespace,data,updated_at) VALUES ($1,$2,$3::jsonb,$4)
		 ON CONFLICT (user_id,namespace) DO UPDATE SET data=EXCLUDED.data, updated_at=EXCLUDED.updated_at`,
		u.ID, ns, string(in.Data), now)
	if err != nil {
		fail(w, 503, "database_unavailable", "Could not save synced data.")
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true, "namespace": ns, "updatedAt": now})
}

func handleFeedback(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Rating  int    `json:"rating"`
		Comment string `json:"comment"`
		Context string `json:"context"`
	}
	if !decodeBody(w, r, &in) {
		return
	}
	if in.Rating < 0 || in.Rating > 5 || len(in.Comment) > 2000 {
		fail(w, 400, "invalid_feedback", "Rating must be 0-5 and comment under 2000 characters.")
		return
	}
	if !dbConfigured() {
		writeJSON(w, 200, map[string]any{"ok": true, "stored": false, "message": "Thanks. Feedback is saved on this device until the database is connected."})
		return
	}
	if err := ensureSchema(r.Context()); err != nil {
		fail(w, 503, "database_unavailable", "Could not store feedback.")
		return
	}
	userID := ""
	if u, err := currentUser(r); err == nil {
		userID = u.ID
	}
	_, err := dbQuery(r.Context(),
		`INSERT INTO feedback (id,user_id,rating,comment,context,created_at) VALUES ($1,NULLIF($2,''),$3,$4,$5,$6)`,
		randomHex(16), userID, in.Rating, strings.TrimSpace(in.Comment), truncate(in.Context, 120), time.Now().UTC().Format(time.RFC3339))
	if err != nil {
		fail(w, 503, "database_unavailable", "Could not store feedback.")
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true, "stored": true, "message": "Thank you. Your comment helps Scratch grow."})
}

func handleConnections(w http.ResponseWriter, r *http.Request) {
	type provider struct {
		ID     string `json:"id"`
		Name   string `json:"name"`
		Status string `json:"status"` // oauth_ready | setup_required | browser
		Note   string `json:"note"`
	}
	mk := func(id, name, envKey, note string) provider {
		status := "setup_required"
		if strings.TrimSpace(os.Getenv(envKey)) != "" {
			status = "oauth_ready"
		}
		return provider{id, name, status, note}
	}
	providers := []provider{
		mk("gmail", "Gmail", "GOOGLE_CLIENT_ID", "Read mail, prepare reply drafts for your approval."),
		mk("google-calendar", "Google Calendar", "GOOGLE_CLIENT_ID", "See your day, prepare events for approval."),
		mk("google-drive", "Google Drive & Docs", "GOOGLE_CLIENT_ID", "Read documents you choose, create documents."),
		mk("outlook", "Outlook Mail & Calendar", "MICROSOFT_CLIENT_ID", "Microsoft mail and calendar."),
		mk("facebook", "Facebook", "META_APP_ID", "Pages, posts and messages where Meta allows."),
		mk("instagram", "Instagram", "META_APP_ID", "Profile, posts and comments where Meta allows."),
		mk("threads", "Threads", "META_APP_ID", "Posts and replies where Meta allows."),
		mk("slack", "Slack", "SLACK_CLIENT_ID", "Channels you choose, drafts for approval."),
		mk("github", "GitHub", "GITHUB_CLIENT_ID", "Repositories, issues and pull requests."),
		{"linkedin", "LinkedIn", "browser", "Through Cloud Browser with your approval. No password in chat."},
		{"whatsapp", "WhatsApp", "browser", "Through Cloud Browser QR sign-in you scan yourself."},
		{"x", "X", "browser", "Through Cloud Browser with your approval."},
		{"youtube", "YouTube", "browser", "Through Cloud Browser with your approval."},
	}
	writeJSON(w, 200, map[string]any{"ok": true, "providers": providers})
}

// ---------- billing (Paystack-ready, honest until keys set) ----------

func handleCheckout(w http.ResponseWriter, r *http.Request) {
	u, err := currentUser(r)
	if err != nil {
		fail(w, 401, "not_signed_in", "Log in before upgrading to Pro.")
		return
	}
	secret := strings.TrimSpace(os.Getenv("PAYSTACK_SECRET_KEY"))
	if secret == "" {
		writeJSON(w, 200, map[string]any{
			"ok": true, "live": false,
			"message": "Payments are not live yet. Pro is $9/month. Add PAYSTACK_SECRET_KEY in Vercel to open checkout. No charge was made.",
			"plan":    "pro", "priceUsd": 9,
		})
		return
	}
	appURL := strings.TrimRight(env("APP_URL", "https://scratch.spibody.online"), "/")
	payload, _ := json.Marshal(map[string]any{
		"email": u.Email, "amount": proPriceCents, "currency": "USD",
		"callback_url": appURL + "/?billing=return",
		"metadata":     map[string]any{"user_id": u.ID, "plan": "pro", "product": "scratch"},
	})
	req, _ := http.NewRequestWithContext(r.Context(), http.MethodPost, "https://api.paystack.co/transaction/initialize", bytes.NewReader(payload))
	req.Header.Set("Authorization", "Bearer "+secret)
	req.Header.Set("Content-Type", "application/json")
	resp, err := httpClient.Do(req)
	if err != nil {
		fail(w, 502, "payment_unavailable", "Checkout could not start. No charge was made.")
		return
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	var out map[string]any
	_ = json.Unmarshal(raw, &out)
	data, _ := out["data"].(map[string]any)
	authURL, _ := data["authorization_url"].(string)
	if resp.StatusCode >= 300 || authURL == "" {
		fail(w, 502, "payment_unavailable", "Checkout could not start. Check Paystack USD settings. No charge was made.")
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true, "live": true, "checkoutUrl": authURL, "reference": data["reference"]})
}

func handlePaystackWebhook(w http.ResponseWriter, r *http.Request) {
	secret := strings.TrimSpace(os.Getenv("PAYSTACK_SECRET_KEY"))
	body, _ := io.ReadAll(io.LimitReader(r.Body, 1<<20))
	if secret == "" {
		fail(w, 503, "setup_required", "Payments are not configured.")
		return
	}
	mac := hmac.New(sha512.New, []byte(secret))
	mac.Write(body)
	expected := hex.EncodeToString(mac.Sum(nil))
	got := r.Header.Get("x-paystack-signature")
	if subtle.ConstantTimeCompare([]byte(expected), []byte(got)) != 1 {
		fail(w, 401, "bad_signature", "Invalid webhook signature.")
		return
	}
	var event struct {
		Event string `json:"event"`
		Data  struct {
			Reference string `json:"reference"`
			Status    string `json:"status"`
			Amount    int    `json:"amount"`
			Currency  string `json:"currency"`
			Metadata  struct {
				UserID string `json:"user_id"`
				Plan   string `json:"plan"`
			} `json:"metadata"`
		} `json:"data"`
	}
	if err := json.Unmarshal(body, &event); err != nil {
		fail(w, 400, "bad_json", "Invalid webhook body.")
		return
	}
	if dbConfigured() {
		_ = ensureSchema(r.Context())
		_, _ = dbQuery(r.Context(),
			`INSERT INTO billing_events (id,user_id,event,reference,payload,created_at) VALUES ($1,NULLIF($2,''),$3,$4,$5::jsonb,$6)`,
			randomHex(16), event.Data.Metadata.UserID, event.Event, event.Data.Reference, string(body), time.Now().UTC().Format(time.RFC3339))
		if event.Event == "charge.success" && event.Data.Status == "success" &&
			event.Data.Amount >= proPriceCents && event.Data.Metadata.UserID != "" {
			_, _ = dbQuery(r.Context(), `UPDATE users SET plan='pro' WHERE id=$1`, event.Data.Metadata.UserID)
		}
	}
	writeJSON(w, 200, map[string]any{"ok": true})
}

// ---------- cloud browser worker proxy ----------

func browserWorkerConfigured() bool {
	return strings.TrimSpace(os.Getenv("BROWSER_WORKER_URL")) != ""
}

func proxyBrowser(w http.ResponseWriter, r *http.Request, method, path string, payload any) {
	base := strings.TrimRight(strings.TrimSpace(os.Getenv("BROWSER_WORKER_URL")), "/")
	if base == "" {
		fail(w, http.StatusServiceUnavailable, "browser_backend_required",
			"Cloud Browser needs the browser worker service. Deploy browser-worker/ and set BROWSER_WORKER_URL and BROWSER_WORKER_TOKEN in Vercel. Scratch will not fake browsing.")
		return
	}
	var body io.Reader
	if payload != nil {
		raw, _ := json.Marshal(payload)
		body = bytes.NewReader(raw)
	}
	req, err := http.NewRequestWithContext(r.Context(), method, base+path, body)
	if err != nil {
		fail(w, 500, "browser_error", "Browser worker URL is invalid.")
		return
	}
	req.Header.Set("Content-Type", "application/json")
	if token := strings.TrimSpace(os.Getenv("BROWSER_WORKER_TOKEN")); token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	resp, err := httpClient.Do(req)
	if err != nil {
		fail(w, 502, "browser_unreachable", "Browser worker is not reachable. Check it is running.")
		return
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 8<<20))
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(resp.StatusCode)
	_, _ = w.Write(raw)
}

func handleBrowserTasks(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodGet {
		id := r.URL.Query().Get("id")
		if id == "" {
			fail(w, 400, "missing_id", "Task id is required.")
			return
		}
		proxyBrowser(w, r, http.MethodGet, "/tasks/"+url.PathEscape(id), nil)
		return
	}
	if rateLimited(r, "browser", 60, time.Hour) {
		fail(w, 429, "rate_limited", "Too many browser tasks this hour.")
		return
	}
	var in struct {
		Instruction string `json:"instruction"`
		URL         string `json:"url"`
	}
	if !decodeBody(w, r, &in) {
		return
	}
	in.Instruction = strings.TrimSpace(in.Instruction)
	if in.Instruction == "" && in.URL == "" {
		fail(w, 400, "empty_task", "Tell Scratch what to do in the browser.")
		return
	}
	userID := ""
	if u, err := currentUser(r); err == nil {
		userID = u.ID
	}
	proxyBrowser(w, r, http.MethodPost, "/tasks", map[string]any{
		"instruction": in.Instruction, "url": in.URL, "userId": userID,
		"approvalPolicy": "always_ask_before_send_post_submit_buy_delete_react",
	})
}

func handleBrowserAction(w http.ResponseWriter, r *http.Request) {
	var in struct {
		TaskID      string `json:"taskId"`
		Action      string `json:"action"` // approve | cancel | instruct
		Instruction string `json:"instruction"`
	}
	if !decodeBody(w, r, &in) {
		return
	}
	if in.TaskID == "" || (in.Action != "approve" && in.Action != "cancel" && in.Action != "instruct") {
		fail(w, 400, "invalid_action", "Action must be approve, cancel or instruct with a task id.")
		return
	}
	proxyBrowser(w, r, http.MethodPost, "/tasks/"+url.PathEscape(in.TaskID)+"/action", in)
}

// ---------- health + router ----------

func handleHealth(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, 200, map[string]any{
		"ok": true, "service": "scratch-public", "version": "1.0.0",
		"time": time.Now().UTC().Format(time.RFC3339),
		"config": map[string]any{
			"geminiApi": geminiKey() != "", "aiDiag": lastGeminiDiag,
			"database":      dbConfigured(),
			"databaseReady": schemaReady,
			"dbDiag":        getDbDiag(),
			"email":         os.Getenv("RESEND_API_KEY") != "" || os.Getenv("BREVO_API_KEY") != "",
			"payments":      os.Getenv("PAYSTACK_SECRET_KEY") != "",
			"browserWorker": browserWorkerConfigured(),
			"model":         env("GEMINI_MODEL", defaultModel),
			"ttsModel":      env("GEMINI_TTS_MODEL", defaultTTS),
		},
	})
}

// normalizedAPIPath recovers the endpoint the client actually asked for,
// whatever shape Vercel delivers to this function:
//   - /api/health                         (direct, original path preserved)
//   - /api/index.go?__scratch_path=health (vercel.json rewrite, path in query)
//   - /api/index.go/health                (suffix form)
//   - /api/index.go                       (bare function URL -> health)
//   - /health, /auth/login                (suffix-only forms)
func normalizedAPIPath(r *http.Request) string {
	if q := strings.Trim(r.URL.Query().Get("__scratch_path"), "/"); q != "" {
		q = strings.TrimPrefix(q, "api/")
		q = strings.TrimPrefix(q, "index.go/")
		if q == "index.go" || q == "" {
			return "/api/health"
		}
		return "/api/" + q
	}
	path := strings.TrimSuffix(r.URL.Path, "/")
	if path == "" || path == "/api" || path == "/api/index.go" || path == "/index.go" {
		// Bare function URL: honour an original-path header if the
		// platform sent one, otherwise report health.
		for _, h := range []string{"X-Vercel-Original-Path", "X-Original-URL", "X-Matched-Path"} {
			if v := strings.TrimSuffix(r.Header.Get(h), "/"); strings.HasPrefix(v, "/api/") && v != "/api/index.go" {
				return v
			}
		}
		return "/api/health"
	}
	if rest, ok := strings.CutPrefix(path, "/api/index.go/"); ok {
		return "/api/" + rest
	}
	if rest, ok := strings.CutPrefix(path, "/index.go/"); ok {
		return "/api/" + rest
	}
	if !strings.HasPrefix(path, "/api/") {
		return "/api" + path
	}
	return path
}

func Handler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Referrer-Policy", "no-referrer")
	w.Header().Set("Cache-Control", "no-store")
	path := normalizedAPIPath(r)
	switch {
	case path == "/api/health" && r.Method == http.MethodGet:
		handleHealth(w, r)
	case path == "/api/chat" && r.Method == http.MethodPost:
		handleChat(w, r)
	case path == "/api/transcribe" && r.Method == http.MethodPost:
		handleTranscribe(w, r)
	case path == "/api/tts" && r.Method == http.MethodPost:
		handleTTS(w, r)
	case path == "/api/auth/register" && r.Method == http.MethodPost:
		handleRegister(w, r)
	case path == "/api/auth/login" && r.Method == http.MethodPost:
		handleLogin(w, r)
	case path == "/api/auth/logout" && r.Method == http.MethodPost:
		handleLogout(w, r)
	case path == "/api/auth/me" && r.Method == http.MethodGet:
		u, err := currentUser(r)
		if err != nil {
			fail(w, 401, "not_signed_in", "Not signed in.")
			return
		}
		writeJSON(w, 200, map[string]any{"ok": true, "user": u})
	case path == "/api/auth/reset-request" && r.Method == http.MethodPost:
		handleResetRequest(w, r)
	case path == "/api/auth/reset-confirm" && r.Method == http.MethodPost:
		handleResetConfirm(w, r)
	case path == "/api/data" && (r.Method == http.MethodGet || r.Method == http.MethodPut):
		handleData(w, r)
	case path == "/api/feedback" && r.Method == http.MethodPost:
		handleFeedback(w, r)
	case path == "/api/connections" && r.Method == http.MethodGet:
		handleConnections(w, r)
	case path == "/api/billing/checkout" && r.Method == http.MethodPost:
		handleCheckout(w, r)
	case path == "/api/billing/webhook" && r.Method == http.MethodPost:
		handlePaystackWebhook(w, r)
	case path == "/api/browser/tasks" && (r.Method == http.MethodGet || r.Method == http.MethodPost):
		handleBrowserTasks(w, r)
	case path == "/api/browser/action" && r.Method == http.MethodPost:
		handleBrowserAction(w, r)
	default:
		fail(w, 404, "not_found", "Unknown Scratch API endpoint.")
	}
}
