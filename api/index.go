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
//	GET  /api/connections          per-user account connection states
//	POST /api/connections/<p>/start|disconnect|check, GET .../callback (OAuth)
//	GET  /api/connections/read?kind=email|calendar|drive|github (read-only)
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
	"crypto/aes"
	"crypto/cipher"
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
		`CREATE TABLE IF NOT EXISTS connections (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, provider TEXT NOT NULL, identity TEXT, identity_id TEXT, access_token_enc TEXT NOT NULL, refresh_token_enc TEXT, scope TEXT, status TEXT NOT NULL DEFAULT 'connected', expires_at TEXT, last_checked_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (user_id, provider))`,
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
	return callGeminiOnceTools(ctx, model, contents, generationConfig, system, nil)
}
func callGeminiOnceTools(ctx context.Context, model string, contents []map[string]any, generationConfig map[string]any, system string, tools []map[string]any) (map[string]any, int, error) {
    key := geminiKey()
    if key == "" { return nil, 0, fmt.Errorf("GEMINI_API_KEY not set") }
    payload := map[string]any{"contents": contents}
    if generationConfig != nil { payload["generationConfig"] = generationConfig }
    if len(tools) > 0 { payload["tools"] = tools }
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

func groundingSources(out map[string]any) []map[string]any {
	cands, _ := out["candidates"].([]any)
	if len(cands) == 0 {
		return nil
	}
	c0, _ := cands[0].(map[string]any)
	meta, _ := c0["groundingMetadata"].(map[string]any)
	chunks, _ := meta["groundingChunks"].([]any)
	seen := map[string]bool{}
	var sources []map[string]any
	for _, ch := range chunks {
		cm, _ := ch.(map[string]any)
		web, _ := cm["web"].(map[string]any)
		uri, _ := web["uri"].(string)
		title, _ := web["title"].(string)
		if uri == "" || seen[uri] || !(strings.HasPrefix(uri, "https://") || strings.HasPrefix(uri, "http://")) {
			continue
		}
		seen[uri] = true
		if title == "" {
			title = uri
		}
		sources = append(sources, map[string]any{"title": title, "url": uri})
		if len(sources) >= 8 {
			break
		}
	}
	return sources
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
You have live Google Search for current questions (today, news, trending, prices, weather, jobs, scores); never claim you cannot browse live internet. When search results are provided use them with sources. Use only the owner's saved context provided in the conversation. If context is missing, ask or mark [add: ...].`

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


func needsLiveSearch(text string) bool {
    t := " " + strings.ToLower(strings.TrimSpace(text)) + " "
    for _, k := range []string{"search for", "search the web", "research", "look up", "today", "latest", "trending", "trendy", "news", "current", "currently", "this week", "weather", "forecast", "price", "prices", "cost of", "how much is", "exchange rate", "bitcoin", "crypto", "stock", "score", "who won", "job", "jobs", "hiring", "vacanc", "election", "release date", "near me", "open now", "happening", "what's on", "whats on"} {
        if strings.Contains(t, k) { return true }
    }
    return false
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
	effectiveMode := in.Mode
	if (effectiveMode == "chat" || effectiveMode == "call" || effectiveMode == "") && needsLiveSearch(last) {
		effectiveMode = "research"
	}
	system := scratchSystem
	if in.Context != "" {
		system += "\n\nOwner saved context (use only this, do not invent beyond it):\n" + truncate(in.Context, 8000)
	}
	switch effectiveMode {
	case "call":
		system += "\n\nVoice call mode: reply in 1-3 short spoken sentences. No lists, no markdown, no URLs read aloud."
	case "story":
		system += "\n\nStory mode: tell one engaging scene, then offer 3 choices plus invite the owner's own move. Historical stories stay truthful; label dramatisation. Never invent Likpakpaln words."
	case "document":
		system += "\n\nDocument mode: produce a complete professional document. Mark missing facts as [add: ...]."
	case "research":
		if in.Mode == "call" { system += "\n\nVoice call: 1-3 short spoken sentences, no URLs read aloud." }
		system += "\n\nResearch mode: use Google Search grounding for current facts. Use the search tool before answering. Answer directly in the final reply, never say you are searching or checking, cite what the sources support, and say plainly when sources do not settle a point. Today is " + time.Now().UTC().Format("2 January 2006") + " (UTC)."
	}
	if effectiveMode == "research" {
		tools := []map[string]any{{"google_search": map[string]any{}}}
		var fallbackReply string
		// Grounding is most reliable on the 2.5 Flash family; try those
		// first, then the normal configured fallback chain.
		researchModels := []string{"gemini-2.5-flash", "gemini-2.5-flash-lite"}
		for _, model := range geminiModels() {
			seen := false
			for _, existing := range researchModels {
				if existing == model {
					seen = true
				}
			}
			if !seen {
				researchModels = append(researchModels, model)
			}
		}
		for _, model := range researchModels {
			out, _, err := callGeminiOnceTools(r.Context(), model, contents,
				map[string]any{"temperature": 0.4, "maxOutputTokens": 2048}, system, tools)
			if err != nil {
				continue
			}
			reply := geminiText(out)
			if reply == "" {
				continue
			}
			sources := groundingSources(out)
			if len(sources) > 0 {
				writeJSON(w, 200, map[string]any{"ok": true, "provider": "gemini-research",
					"research": true, "liveSearch": true, "reply": reply,
					"sources": sources, "emotion": detectEmotion(last)})
				return
			}
			if fallbackReply == "" {
				fallbackReply = reply
			}
		}
		note := "Live search is unavailable right now, so this answer is from my knowledge, not live sources.\n\n"
		fallbackSystem := system + "\n\nLive search did not return sources for this request. Answer usefully from knowledge only. Do not claim the information is latest or current, do not say you are searching or checking, and plainly mark any time-sensitive detail you cannot verify."
		out, err := callGemini(r.Context(), env("GEMINI_MODEL", defaultModel), contents,
			map[string]any{"temperature": 0.7, "maxOutputTokens": 2048}, fallbackSystem)
		if err != nil {
			if fallbackReply != "" {
				writeJSON(w, 200, map[string]any{"ok": true, "provider": "gemini",
					"research": true, "liveSearch": false, "reply": note + fallbackReply,
					"sources": []map[string]any{}, "emotion": detectEmotion(last)})
				return
			}
			fail(w, 502, "ai_unavailable", "Scratch brain could not answer ("+lastGeminiDiag+"). Tap Retry.")
			return
		}
		reply := geminiText(out)
		if reply == "" {
			fail(w, 502, "ai_empty", "Scratch got an empty reply. Try again.")
			return
		}
		writeJSON(w, 200, map[string]any{"ok": true, "provider": "gemini",
			"research": true, "liveSearch": false, "reply": note + reply,
			"sources": []map[string]any{}, "emotion": detectEmotion(last)})
		return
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

// ---------- account connections (real OAuth, read-only first) ----------
//
// Google (Gmail+Calendar+Drive, one consent), GitHub, Microsoft
// (Outlook mail+calendar), Slack and Meta (Facebook/Instagram/Threads)
// use the authorization-code flow with a state nonce and PKCE where the
// provider supports it. Tokens are AES-GCM encrypted at rest with
// CONNECTIONS_ENCRYPTION_KEY; without that key nothing is stored and
// every provider honestly reports founder setup required. Tokens are
// never logged and never returned to the client. LinkedIn, WhatsApp,
// X and YouTube stay Cloud Browser (worker-dependent), never fake OAuth.

type oauthProvider struct {
	ID          string
	Label       string
	AuthURL     string
	TokenURL    string
	Scopes      string
	UserScopes  string // Slack user scopes
	ClientIDEnv string
	SecretEnv   string
	PKCE        bool
	ExtraAuth   map[string]string
	SetupSteps  []string
}

var oauthProviders = map[string]oauthProvider{
	"google": {
		ID: "google", Label: "Google", PKCE: true,
		AuthURL:  "https://accounts.google.com/o/oauth2/v2/auth",
		TokenURL: "https://oauth2.googleapis.com/token",
		Scopes: "openid email profile https://www.googleapis.com/auth/gmail.readonly " +
			"https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/drive.readonly",
		ClientIDEnv: "GOOGLE_CLIENT_ID", SecretEnv: "GOOGLE_CLIENT_SECRET",
		ExtraAuth: map[string]string{"access_type": "offline", "prompt": "consent", "include_granted_scopes": "true"},
		SetupSteps: []string{
			"Open console.cloud.google.com on your phone and sign in with your Google account.",
			"Create a project named Scratch (or pick your project).",
			"APIs & Services → Library: enable Gmail API, Google Calendar API and Google Drive API.",
			"APIs & Services → OAuth consent screen: External, app name Scratch, your email as support and developer contact. Add yourself as a test user while the app is in Testing.",
			"APIs & Services → Credentials → Create credentials → OAuth client ID → Web application. Name it Scratch.",
			"Under Authorized redirect URIs, paste the exact redirect URI below. Save.",
			"Copy the Client ID and Client secret into Vercel as GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. Never paste them in chat.",
			"Also add CONNECTIONS_ENCRYPTION_KEY in Vercel: a long random secret only you keep (32+ characters). Then redeploy.",
		},
	},
	"github": {
		ID: "github", Label: "GitHub",
		AuthURL:     "https://github.com/login/oauth/authorize",
		TokenURL:    "https://github.com/login/oauth/access_token",
		Scopes:      "read:user user:email",
		ClientIDEnv: "GITHUB_CLIENT_ID", SecretEnv: "GITHUB_CLIENT_SECRET",
		SetupSteps: []string{
			"Open github.com → Settings → Developer settings → OAuth Apps → New OAuth App.",
			"Application name: Scratch. Homepage URL: your Scratch address.",
			"Authorization callback URL: paste the exact redirect URI below. Register application.",
			"Copy the Client ID, then Generate a new client secret.",
			"Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in Vercel. Never paste them in chat.",
			"Also add CONNECTIONS_ENCRYPTION_KEY in Vercel (long random secret, 32+ characters). Then redeploy.",
		},
	},
	"microsoft": {
		ID: "microsoft", Label: "Microsoft", PKCE: true,
		AuthURL:     "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
		TokenURL:    "https://login.microsoftonline.com/common/oauth2/v2.0/token",
		Scopes:      "openid email profile offline_access User.Read Mail.Read Calendars.Read",
		ClientIDEnv: "MICROSOFT_CLIENT_ID", SecretEnv: "MICROSOFT_CLIENT_SECRET",
		SetupSteps: []string{
			"Open portal.azure.com → Microsoft Entra ID → App registrations → New registration. Name: Scratch.",
			"Supported account types: accounts in any organizational directory and personal Microsoft accounts.",
			"Redirect URI: platform Web, paste the exact redirect URI below. Register.",
			"Certificates & secrets → New client secret. Copy the secret value at once.",
			"API permissions → Microsoft Graph delegated: User.Read, Mail.Read, Calendars.Read, offline_access.",
			"Add MICROSOFT_CLIENT_ID (Application/client ID) and MICROSOFT_CLIENT_SECRET in Vercel, plus CONNECTIONS_ENCRYPTION_KEY. Then redeploy.",
		},
	},
	"slack": {
		ID: "slack", Label: "Slack",
		AuthURL:     "https://slack.com/oauth/v2/authorize",
		TokenURL:    "https://slack.com/api/oauth.v2.access",
		UserScopes:  "channels:read,channels:history,users:read",
		ClientIDEnv: "SLACK_CLIENT_ID", SecretEnv: "SLACK_CLIENT_SECRET",
		SetupSteps: []string{
			"Open api.slack.com/apps → Create New App → From scratch. Name: Scratch, pick your workspace.",
			"OAuth & Permissions → Redirect URLs: paste the exact redirect URI below and Save.",
			"OAuth & Permissions → User Token Scopes: add channels:read, channels:history, users:read.",
			"Basic Information: copy Client ID and Client Secret.",
			"Add SLACK_CLIENT_ID and SLACK_CLIENT_SECRET in Vercel, plus CONNECTIONS_ENCRYPTION_KEY. Then redeploy.",
		},
	},
	"meta": {
		ID: "meta", Label: "Meta",
		AuthURL:     "https://www.facebook.com/v21.0/dialog/oauth",
		TokenURL:    "https://graph.facebook.com/v21.0/oauth/access_token",
		Scopes:      "public_profile,email,pages_show_list,pages_read_engagement,instagram_basic",
		ClientIDEnv: "META_APP_ID", SecretEnv: "META_APP_SECRET",
		SetupSteps: []string{
			"Open developers.facebook.com → My Apps → Create App. Name: Scratch.",
			"Add Facebook Login product. Settings → Valid OAuth Redirect URIs: paste the exact redirect URI below. Save.",
			"App settings → Basic: copy App ID and App Secret.",
			"Add META_APP_ID and META_APP_SECRET in Vercel, plus CONNECTIONS_ENCRYPTION_KEY. Then redeploy.",
			"Honest limit: Instagram and Pages permissions need Meta App Review before people outside app roles can connect. Your own account works first as app admin/tester. Threads uses its own Threads app/API in Meta, so Threads stays limited until that is set up and approved.",
		},
	},
}

func connectionsKey() []byte {
	raw := cleanEnvValue(os.Getenv("CONNECTIONS_ENCRYPTION_KEY"))
	if len(raw) < 32 {
		return nil
	}
	if b, err := base64.StdEncoding.DecodeString(raw); err == nil && len(b) == 32 {
		return b
	}
	if b, err := hex.DecodeString(raw); err == nil && len(b) == 32 {
		return b
	}
	sum := sha256.Sum256([]byte(raw))
	return sum[:]
}

func encryptToken(plain string) (string, error) {
	key := connectionsKey()
	if key == nil {
		return "", fmt.Errorf("CONNECTIONS_ENCRYPTION_KEY not set")
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := rand.Read(nonce); err != nil {
		return "", err
	}
	sealed := gcm.Seal(nonce, nonce, []byte(plain), nil)
	return base64.StdEncoding.EncodeToString(sealed), nil
}

func decryptToken(enc string) (string, error) {
	key := connectionsKey()
	if key == nil {
		return "", fmt.Errorf("CONNECTIONS_ENCRYPTION_KEY not set")
	}
	raw, err := base64.StdEncoding.DecodeString(enc)
	if err != nil {
		return "", err
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	if len(raw) <= gcm.NonceSize() {
		return "", fmt.Errorf("stored token is damaged")
	}
	plain, err := gcm.Open(nil, raw[:gcm.NonceSize()], raw[gcm.NonceSize():], nil)
	if err != nil {
		return "", err
	}
	return string(plain), nil
}

// appBaseURL only ever returns an allowlisted origin, never an
// attacker-controlled host, so callbacks cannot become open redirects.
func appBaseURL(r *http.Request) string {
	allowed := map[string]bool{
		"scratch-five-tau.vercel.app": true,
		"scratch.spibody.online":      true,
		"www.spibody.online":          false,
	}
	// Prefer the allowlisted host he actually opened (Vercel today,
	// scratch.spibody.online once that domain is live), then APP_URL.
	host := r.Header.Get("X-Forwarded-Host")
	if host == "" {
		host = r.Host
	}
	host = strings.ToLower(strings.TrimSpace(strings.Split(host, ",")[0]))
	if allowed[host] {
		return "https://" + host
	}
	if appURL := strings.TrimRight(cleanEnvValue(os.Getenv("APP_URL")), "/"); appURL != "" {
		if u, err := url.Parse(appURL); err == nil && u.Scheme == "https" && allowed[u.Host] {
			return "https://" + u.Host
		}
	}
	return "https://scratch-five-tau.vercel.app"
}

func redirectURI(r *http.Request, provider string) string {
	return appBaseURL(r) + "/api/connections/" + provider + "/callback"
}

func providerReady(p oauthProvider) bool {
	return cleanEnvValue(os.Getenv(p.ClientIDEnv)) != "" &&
		cleanEnvValue(os.Getenv(p.SecretEnv)) != "" &&
		connectionsKey() != nil && dbConfigured()
}

func providerSetup(r *http.Request, p oauthProvider) map[string]any {
	return map[string]any{
		"id": p.ID, "provider": p.ID, "label": p.Label, "name": p.Label,
		"setupRequired": true, "connected": false,
		"redirectUri": redirectURI(r, p.ID),
		"envVars":     []string{p.ClientIDEnv, p.SecretEnv, "CONNECTIONS_ENCRYPTION_KEY", "APP_URL"},
		"setupSteps":  p.SetupSteps,
	}
}

type connectionRow struct {
	Provider, Identity, IdentityID, Status, Scope, ExpiresAt, LastChecked string
	AccessEnc, RefreshEnc                                                  string
}

func loadConnection(ctx context.Context, userID, provider string) (*connectionRow, error) {
	rows, err := dbQuery(ctx,
		`SELECT provider,identity,identity_id,status,scope,expires_at,last_checked_at,access_token_enc,refresh_token_enc
		 FROM connections WHERE user_id=$1 AND provider=$2`, userID, provider)
	if err != nil || len(rows) == 0 {
		return nil, err
	}
	r := rows[0]
	return &connectionRow{
		Provider: rowString(r, "provider"), Identity: rowString(r, "identity"),
		IdentityID: rowString(r, "identity_id"), Status: rowString(r, "status"),
		Scope: rowString(r, "scope"), ExpiresAt: rowString(r, "expires_at"),
		LastChecked: rowString(r, "last_checked_at"),
		AccessEnc:   rowString(r, "access_token_enc"), RefreshEnc: rowString(r, "refresh_token_enc"),
	}, nil
}

func handleConnections(w http.ResponseWriter, r *http.Request) {
	// Status is per signed-in user; signed-out callers only see setup
	// states, never anyone's identity.
	var me *user
	if u, err := currentUser(r); err == nil {
		me = u
	}
	rows := map[string]*connectionRow{}
	if me != nil && dbConfigured() {
		if err := ensureSchema(r.Context()); err == nil {
			dbRows, _ := dbQuery(r.Context(),
				`SELECT provider,identity,identity_id,status,scope,expires_at,last_checked_at,access_token_enc,refresh_token_enc
				 FROM connections WHERE user_id=$1`, me.ID)
			for _, row := range dbRows {
				cr := &connectionRow{
					Provider: rowString(row, "provider"), Identity: rowString(row, "identity"),
					IdentityID: rowString(row, "identity_id"), Status: rowString(row, "status"),
					Scope: rowString(row, "scope"), ExpiresAt: rowString(row, "expires_at"),
					LastChecked: rowString(row, "last_checked_at"),
					AccessEnc:   rowString(row, "access_token_enc"), RefreshEnc: rowString(row, "refresh_token_enc"),
				}
				rows[cr.Provider] = cr
			}
		}
	}
	type svc struct{ id, label, provider, group, note string }
	services := []svc{
		{"gmail", "Gmail", "google", "Google", "Recent unread mail summary. Reply drafts for approval only, nothing sends."},
		{"google-calendar", "Google Calendar", "google", "Google", "Today and upcoming events, read-only."},
		{"google-drive", "Google Drive", "google", "Google", "Recent Drive files, read-only."},
		{"outlook", "Outlook Mail & Calendar", "microsoft", "Microsoft", "Unread mail and upcoming events, read-only."},
		{"github", "GitHub", "github", "GitHub", "Your repositories and assigned issues, read-only."},
		{"slack", "Slack", "slack", "Slack", "Channels you can read. Drafts for approval only."},
		{"facebook", "Facebook", "meta", "Meta", "Profile and Pages where Meta permissions allow. App Review limits apply."},
		{"instagram", "Instagram", "meta", "Meta", "Profile where Meta permissions allow. App Review limits apply."},
		{"threads", "Threads", "meta", "Meta", "Threads needs its own Meta Threads app and approval; limited until then."},
	}
	providers := []map[string]any{}
	for _, s := range services {
		p := oauthProviders[s.provider]
		row := rows[s.provider]
		connected := row != nil && row.Status == "connected"
		needsReconnect := row != nil && row.Status != "connected"
		entry := map[string]any{
			"id": s.id, "label": s.label, "name": s.label, "provider": s.provider,
			"group": s.group, "note": s.note, "browser": false,
			"connected": connected, "needsReconnect": needsReconnect,
			"setupRequired": !providerReady(p),
			"redirectUri":   redirectURI(r, s.provider),
			"envVars":       []string{p.ClientIDEnv, p.SecretEnv, "CONNECTIONS_ENCRYPTION_KEY", "APP_URL"},
			"setupSteps":    p.SetupSteps,
			"status":        "setup_required",
		}
		if providerReady(p) {
			entry["status"] = "oauth_ready"
		}
		if connected {
			entry["status"] = "connected"
			entry["identity"] = row.Identity
			entry["lastChecked"] = row.LastChecked
		}
		if needsReconnect {
			entry["status"] = "reconnect"
			entry["identity"] = row.Identity
			entry["lastChecked"] = row.LastChecked
		}
		providers = append(providers, entry)
	}
	for _, b := range []svc{
		{"linkedin", "LinkedIn", "", "Cloud Browser", "Through Cloud Browser with your approval. No password in chat."},
		{"whatsapp", "WhatsApp", "", "Cloud Browser", "Through Cloud Browser QR sign-in you scan yourself."},
		{"x", "X", "", "Cloud Browser", "Through Cloud Browser with your approval."},
		{"youtube", "YouTube", "", "Cloud Browser", "Through Cloud Browser with your approval."},
	} {
		providers = append(providers, map[string]any{
			"id": b.id, "label": b.label, "name": b.label, "provider": "",
			"group": b.group, "note": b.note, "browser": true,
			"connected": false, "setupRequired": false, "status": "browser",
		})
	}
	writeJSON(w, 200, map[string]any{"ok": true, "signedIn": me != nil, "providers": providers})
}

// OAuth state cookie: state nonce + PKCE verifier, HMAC-signed, short-lived.
func oauthStateCookie(w http.ResponseWriter, r *http.Request, provider, userID, state, verifier string) {
	payload, _ := json.Marshal(map[string]string{
		"provider": provider, "user": userID, "state": state, "verifier": verifier,
		"exp": strconv.FormatInt(time.Now().Add(10*time.Minute).Unix(), 10),
	})
	mac := hmac.New(sha256.New, connectionsKey())
	mac.Write(payload)
	value := base64.RawURLEncoding.EncodeToString(payload) + "." +
		base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	secure := r.TLS != nil || strings.EqualFold(r.Header.Get("x-forwarded-proto"), "https")
	http.SetCookie(w, &http.Cookie{
		Name: "scratch_oauth_state", Value: value, Path: "/api/connections",
		HttpOnly: true, Secure: secure, SameSite: http.SameSiteLaxMode, MaxAge: 600,
	})
}

func readOAuthState(r *http.Request, provider, userID, state string) (string, bool) {
	c, err := r.Cookie("scratch_oauth_state")
	if err != nil || connectionsKey() == nil {
		return "", false
	}
	parts := strings.Split(c.Value, ".")
	if len(parts) != 2 {
		return "", false
	}
	payload, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return "", false
	}
	sig, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return "", false
	}
	mac := hmac.New(sha256.New, connectionsKey())
	mac.Write(payload)
	if subtle.ConstantTimeCompare(sig, mac.Sum(nil)) != 1 {
		return "", false
	}
	var data map[string]string
	if json.Unmarshal(payload, &data) != nil {
		return "", false
	}
	exp, _ := strconv.ParseInt(data["exp"], 10, 64)
	if time.Now().Unix() > exp {
		return "", false
	}
	if data["provider"] != provider || data["user"] != userID ||
		subtle.ConstantTimeCompare([]byte(data["state"]), []byte(state)) != 1 {
		return "", false
	}
	return data["verifier"], true
}

func handleConnectionStart(w http.ResponseWriter, r *http.Request, p oauthProvider) {
	me, err := currentUser(r)
	if err != nil {
		fail(w, 401, "not_signed_in", "Log in to Scratch first, then connect accounts. Tokens are stored encrypted on the server.")
		return
	}
	if !providerReady(p) {
		writeJSON(w, 200, map[string]any{"ok": false, "setupRequired": true,
			"message":  p.Label + " is not set up yet. Follow the founder setup steps, then tap Connect again.",
			"provider": providerSetup(r, p)})
		return
	}
	if err := ensureSchema(r.Context()); err != nil {
		fail(w, 503, "database_unavailable", "Scratch database is waking up. Try again in a few seconds.")
		return
	}
	state := randomHex(24)
	verifier := ""
	q := url.Values{}
	q.Set("client_id", cleanEnvValue(os.Getenv(p.ClientIDEnv)))
	q.Set("redirect_uri", redirectURI(r, p.ID))
	q.Set("response_type", "code")
	q.Set("state", state)
	if p.Scopes != "" {
		q.Set("scope", p.Scopes)
	}
	if p.UserScopes != "" {
		q.Set("user_scope", p.UserScopes)
	}
	for k, v := range p.ExtraAuth {
		q.Set(k, v)
	}
	if p.PKCE {
		verifier = randomHex(32)
		sum := sha256.Sum256([]byte(verifier))
		q.Set("code_challenge", base64.RawURLEncoding.EncodeToString(sum[:]))
		q.Set("code_challenge_method", "S256")
	}
	oauthStateCookie(w, r, p.ID, me.ID, state, verifier)
	authURL := p.AuthURL + "?" + q.Encode()
	if r.Method == http.MethodGet {
		http.Redirect(w, r, authURL, http.StatusFound)
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true, "authorizationUrl": authURL})
}

func providerTokenRequest(ctx context.Context, p oauthProvider, form url.Values) (map[string]any, error) {
	if p.ID == "meta" {
		// Meta token exchange is a GET with query parameters.
		req, err := http.NewRequestWithContext(ctx, http.MethodGet,
			p.TokenURL+"?"+form.Encode(), nil)
		if err != nil {
			return nil, err
		}
		req.Header.Set("Accept", "application/json")
		resp, err := httpClient.Do(req)
		if err != nil {
			return nil, err
		}
		defer resp.Body.Close()
		raw, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
		var out map[string]any
		if json.Unmarshal(raw, &out) != nil {
			return nil, fmt.Errorf("provider sent an unreadable token reply")
		}
		if resp.StatusCode >= 300 {
			return nil, fmt.Errorf("provider token exchange failed (%d)", resp.StatusCode)
		}
		return out, nil
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, p.TokenURL,
		strings.NewReader(form.Encode()))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	req.Header.Set("Accept", "application/json")
	resp, err := httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	var out map[string]any
	if json.Unmarshal(raw, &out) != nil {
		return nil, fmt.Errorf("provider sent an unreadable token reply")
	}
	if resp.StatusCode >= 300 {
		return nil, fmt.Errorf("provider token exchange failed (%d)", resp.StatusCode)
	}
	if okFlag, exists := out["ok"].(bool); exists && !okFlag {
		return nil, fmt.Errorf("provider token exchange failed")
	}
	return out, nil
}

func providerGET(ctx context.Context, rawURL, token string) (any, int, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
	if err != nil {
		return nil, 0, err
	}
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "Scratch-by-Spidody")
	resp, err := httpClient.Do(req)
	if err != nil {
		return nil, 0, err
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	var out any
	if json.Unmarshal(raw, &out) != nil {
		return nil, resp.StatusCode, fmt.Errorf("provider sent an unreadable reply")
	}
	return out, resp.StatusCode, nil
}

func mapOf(v any) map[string]any {
	m, _ := v.(map[string]any)
	return m
}
func arrOf(v any) []any {
	a, _ := v.([]any)
	return a
}
func strOf(m map[string]any, key string) string {
	if m == nil {
		return ""
	}
	s, _ := m[key].(string)
	return s
}

func fetchIdentity(ctx context.Context, provider, token string) (string, string, error) {
	switch provider {
	case "google":
		out, status, err := providerGET(ctx, "https://openidconnect.googleapis.com/v1/userinfo", token)
		if err != nil || status >= 300 {
			return "", "", fmt.Errorf("could not read Google identity")
		}
		m := mapOf(out)
		id := strOf(m, "email")
		if id == "" {
			id = strOf(m, "name")
		}
		return id, strOf(m, "sub"), nil
	case "github":
		out, status, err := providerGET(ctx, "https://api.github.com/user", token)
		if err != nil || status >= 300 {
			return "", "", fmt.Errorf("could not read GitHub identity")
		}
		m := mapOf(out)
		return strOf(m, "login"), fmt.Sprint(m["id"]), nil
	case "microsoft":
		out, status, err := providerGET(ctx, "https://graph.microsoft.com/v1.0/me", token)
		if err != nil || status >= 300 {
			return "", "", fmt.Errorf("could not read Microsoft identity")
		}
		m := mapOf(out)
		id := strOf(m, "mail")
		if id == "" {
			id = strOf(m, "userPrincipalName")
		}
		return id, strOf(m, "id"), nil
	case "slack":
		out, status, err := providerGET(ctx, "https://slack.com/api/auth.test", token)
		if err != nil || status >= 300 || mapOf(out)["ok"] != true {
			return "", "", fmt.Errorf("could not read Slack identity")
		}
		m := mapOf(out)
		id := strOf(m, "user")
		if team := strOf(m, "team"); team != "" {
			id = id + " (" + team + ")"
		}
		return id, strOf(m, "user_id"), nil
	case "meta":
		out, status, err := providerGET(ctx,
			"https://graph.facebook.com/v21.0/me?fields=id,name,email", token)
		if err != nil || status >= 300 {
			return "", "", fmt.Errorf("could not read Meta identity")
		}
		m := mapOf(out)
		id := strOf(m, "email")
		if id == "" {
			id = strOf(m, "name")
		}
		return id, strOf(m, "id"), nil
	}
	return "", "", fmt.Errorf("unknown provider")
}

func saveConnection(ctx context.Context, userID string, p oauthProvider,
	identity, identityID, access, refresh, scope string, expiresIn float64) error {
	accessEnc, err := encryptToken(access)
	if err != nil {
		return err
	}
	refreshEnc := ""
	if refresh != "" {
		if refreshEnc, err = encryptToken(refresh); err != nil {
			return err
		}
	}
	now := time.Now().UTC()
	expiresAt := ""
	if expiresIn > 0 {
		expiresAt = now.Add(time.Duration(expiresIn) * time.Second).Format(time.RFC3339)
	}
	_, err = dbQuery(ctx,
		`INSERT INTO connections (user_id,provider,identity,identity_id,access_token_enc,refresh_token_enc,scope,status,expires_at,last_checked_at,created_at,updated_at)
		 VALUES ($1,$2,$3,$4,$5,$6,$7,'connected',$8,$9,$9,$9)
		 ON CONFLICT (user_id,provider) DO UPDATE SET identity=EXCLUDED.identity,
		   identity_id=EXCLUDED.identity_id, access_token_enc=EXCLUDED.access_token_enc,
		   refresh_token_enc=CASE WHEN EXCLUDED.refresh_token_enc<>'' THEN EXCLUDED.refresh_token_enc ELSE connections.refresh_token_enc END,
		   scope=EXCLUDED.scope, status='connected', expires_at=EXCLUDED.expires_at,
		   last_checked_at=EXCLUDED.last_checked_at, updated_at=EXCLUDED.updated_at`,
		userID, p.ID, identity, identityID, accessEnc, refreshEnc, scope,
		expiresAt, now.Format(time.RFC3339))
	return err
}

func handleConnectionCallback(w http.ResponseWriter, r *http.Request, p oauthProvider) {
	base := appBaseURL(r)
	me, err := currentUser(r)
	if err != nil {
		http.Redirect(w, r, base+"/?connection_error="+url.QueryEscape("log in to Scratch first, then connect"), http.StatusFound)
		return
	}
	if e := r.URL.Query().Get("error"); e != "" {
		http.Redirect(w, r, base+"/?connection_error="+url.QueryEscape(p.Label+" sign-in was cancelled or denied"), http.StatusFound)
		return
	}
	code := r.URL.Query().Get("code")
	state := r.URL.Query().Get("state")
	verifier, ok := readOAuthState(r, p.ID, me.ID, state)
	if code == "" || !ok {
		http.Redirect(w, r, base+"/?connection_error="+url.QueryEscape("sign-in state did not match; tap Connect and try again"), http.StatusFound)
		return
	}
	// Clear the one-time state cookie.
	http.SetCookie(w, &http.Cookie{Name: "scratch_oauth_state", Value: "", Path: "/api/connections", MaxAge: -1, HttpOnly: true})
	form := url.Values{}
	form.Set("client_id", cleanEnvValue(os.Getenv(p.ClientIDEnv)))
	form.Set("client_secret", cleanEnvValue(os.Getenv(p.SecretEnv)))
	form.Set("code", code)
	form.Set("grant_type", "authorization_code")
	form.Set("redirect_uri", redirectURI(r, p.ID))
	if verifier != "" {
		form.Set("code_verifier", verifier)
	}
	tok, err := providerTokenRequest(r.Context(), p, form)
	if err != nil {
		http.Redirect(w, r, base+"/?connection_error="+url.QueryEscape(p.Label+" token exchange failed; check provider app setup"), http.StatusFound)
		return
	}
	access := strOf(tok, "access_token")
	refresh := strOf(tok, "refresh_token")
	scope := strOf(tok, "scope")
	expiresIn, _ := tok["expires_in"].(float64)
	if p.ID == "slack" {
		if authed := mapOf(tok["authed_user"]); authed != nil && strOf(authed, "access_token") != "" {
			access = strOf(authed, "access_token")
			scope = strOf(authed, "scope")
		}
	}
	if access == "" {
		http.Redirect(w, r, base+"/?connection_error="+url.QueryEscape(p.Label+" returned no access token"), http.StatusFound)
		return
	}
	identity, identityID, err := fetchIdentity(r.Context(), p.ID, access)
	if err != nil {
		http.Redirect(w, r, base+"/?connection_error="+url.QueryEscape(err.Error()), http.StatusFound)
		return
	}
	if err := ensureSchema(r.Context()); err != nil {
		http.Redirect(w, r, base+"/?connection_error="+url.QueryEscape("database waking up; try Connect again"), http.StatusFound)
		return
	}
	if err := saveConnection(r.Context(), me.ID, p, identity, identityID, access, refresh, scope, expiresIn); err != nil {
		http.Redirect(w, r, base+"/?connection_error="+url.QueryEscape("could not store the connection securely"), http.StatusFound)
		return
	}
	http.Redirect(w, r, base+"/?connected="+url.QueryEscape(p.Label), http.StatusFound)
}

// validAccessToken decrypts and refreshes (Google/Microsoft) when needed.
func validAccessToken(ctx context.Context, userID string, p oauthProvider) (string, *connectionRow, error) {
	row, err := loadConnection(ctx, userID, p.ID)
	if err != nil || row == nil {
		return "", nil, fmt.Errorf("not connected")
	}
	access, err := decryptToken(row.AccessEnc)
	if err != nil {
		return "", row, fmt.Errorf("stored token cannot be read; reconnect")
	}
	if row.ExpiresAt != "" {
		exp, perr := time.Parse(time.RFC3339, row.ExpiresAt)
		if perr == nil && time.Now().Add(60*time.Second).After(exp) {
			if row.RefreshEnc == "" {
				_, _ = dbQuery(ctx, `UPDATE connections SET status='reconnect' WHERE user_id=$1 AND provider=$2`, userID, p.ID)
				return "", row, fmt.Errorf("connection expired; reconnect")
			}
			refresh, derr := decryptToken(row.RefreshEnc)
			if derr != nil {
				return "", row, fmt.Errorf("stored refresh token cannot be read; reconnect")
			}
			form := url.Values{}
			form.Set("client_id", cleanEnvValue(os.Getenv(p.ClientIDEnv)))
			form.Set("client_secret", cleanEnvValue(os.Getenv(p.SecretEnv)))
			form.Set("grant_type", "refresh_token")
			form.Set("refresh_token", refresh)
			tok, terr := providerTokenRequest(ctx, p, form)
			if terr != nil || strOf(tok, "access_token") == "" {
				_, _ = dbQuery(ctx, `UPDATE connections SET status='reconnect' WHERE user_id=$1 AND provider=$2`, userID, p.ID)
				return "", row, fmt.Errorf("connection expired; reconnect")
			}
			access = strOf(tok, "access_token")
			expiresIn, _ := tok["expires_in"].(float64)
			_ = saveConnection(ctx, userID, p, row.Identity, row.IdentityID,
				access, strOf(tok, "refresh_token"), row.Scope, expiresIn)
		}
	}
	return access, row, nil
}

func handleConnectionCheck(w http.ResponseWriter, r *http.Request, p oauthProvider) {
	me, err := currentUser(r)
	if err != nil {
		fail(w, 401, "not_signed_in", "Log in first.")
		return
	}
	token, row, err := validAccessToken(r.Context(), me.ID, p)
	if err != nil {
		writeJSON(w, 200, map[string]any{"ok": false, "needsReconnect": true, "message": err.Error()})
		return
	}
	identity, identityID, err := fetchIdentity(r.Context(), p.ID, token)
	if err != nil {
		_, _ = dbQuery(r.Context(), `UPDATE connections SET status='reconnect' WHERE user_id=$1 AND provider=$2`, me.ID, p.ID)
		writeJSON(w, 200, map[string]any{"ok": false, "needsReconnect": true,
			"message": p.Label + " check failed. Tap Reconnect."})
		return
	}
	now := time.Now().UTC().Format(time.RFC3339)
	_, _ = dbQuery(r.Context(),
		`UPDATE connections SET identity=$3, identity_id=$4, status='connected', last_checked_at=$5, updated_at=$5
		 WHERE user_id=$1 AND provider=$2`, me.ID, p.ID, identity, identityID, now)
	_ = row
	writeJSON(w, 200, map[string]any{"ok": true, "identity": identity, "lastChecked": now})
}

func revokeConnection(ctx context.Context, p oauthProvider, access string) {
	// Best effort only; local deletion always happens.
	switch p.ID {
	case "google":
		form := url.Values{"token": {access}}
		req, err := http.NewRequestWithContext(ctx, http.MethodPost,
			"https://oauth2.googleapis.com/revoke", strings.NewReader(form.Encode()))
		if err == nil {
			req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
			if resp, err := httpClient.Do(req); err == nil {
				resp.Body.Close()
			}
		}
	case "github":
		body, _ := json.Marshal(map[string]string{"access_token": access})
		req, err := http.NewRequestWithContext(ctx, http.MethodDelete,
			"https://api.github.com/applications/"+cleanEnvValue(os.Getenv(p.ClientIDEnv))+"/token",
			bytes.NewReader(body))
		if err == nil {
			req.SetBasicAuth(cleanEnvValue(os.Getenv(p.ClientIDEnv)), cleanEnvValue(os.Getenv(p.SecretEnv)))
			req.Header.Set("Accept", "application/vnd.github+json")
			if resp, err := httpClient.Do(req); err == nil {
				resp.Body.Close()
			}
		}
	case "slack":
		_, _, _ = providerGET(ctx, "https://slack.com/api/auth.revoke", access)
	case "meta":
		req, err := http.NewRequestWithContext(ctx, http.MethodDelete,
			"https://graph.facebook.com/v21.0/me/permissions", nil)
		if err == nil {
			req.Header.Set("Authorization", "Bearer "+access)
			if resp, err := httpClient.Do(req); err == nil {
				resp.Body.Close()
			}
		}
	}
}

func handleConnectionDisconnect(w http.ResponseWriter, r *http.Request, p oauthProvider) {
	me, err := currentUser(r)
	if err != nil {
		fail(w, 401, "not_signed_in", "Log in first.")
		return
	}
	if row, _ := loadConnection(r.Context(), me.ID, p.ID); row != nil {
		if access, derr := decryptToken(row.AccessEnc); derr == nil && access != "" {
			revokeConnection(r.Context(), p, access)
		}
	}
	if _, err := dbQuery(r.Context(),
		`DELETE FROM connections WHERE user_id=$1 AND provider=$2`, me.ID, p.ID); err != nil {
		fail(w, 503, "database_unavailable", "Could not disconnect right now. Try again.")
		return
	}
	writeJSON(w, 200, map[string]any{"ok": true, "disconnected": p.ID})
}

func connectionNotReady(w http.ResponseWriter, r *http.Request, kind, providerID string) {
	p := oauthProviders[providerID]
	if !providerReady(p) {
		writeJSON(w, 200, map[string]any{"ok": false, "setupRequired": true,
			"message":  p.Label + " is not set up yet, so I cannot read your " + kind + ".",
			"nextStep": "Open Connections and tap Connect on " + p.Label + " for the exact founder setup steps (create the provider app, paste the redirect URI, add the env keys in Vercel).",
			"provider": providerSetup(r, p)})
		return
	}
	writeJSON(w, 200, map[string]any{"ok": false, "needsConnect": true,
		"message":  p.Label + " is not connected yet, so I cannot read your " + kind + ".",
		"nextStep": "Open Connections and tap Connect on " + p.Label + ". Read-only first; drafts need your approval."})
}

func handleConnectionRead(w http.ResponseWriter, r *http.Request) {
	me, err := currentUser(r)
	if err != nil {
		fail(w, 401, "not_signed_in", "Log in to Scratch first, then connect accounts.")
		return
	}
	kind := r.URL.Query().Get("kind")
	ctx := r.Context()
	switch kind {
	case "email":
		if token, _, err := validAccessToken(ctx, me.ID, oauthProviders["google"]); err == nil {
			out, status, err := providerGET(ctx,
				"https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=5&q="+url.QueryEscape("is:unread"), token)
			if err == nil && status < 300 {
				lines := []string{}
				for _, item := range arrOf(mapOf(out)["messages"]) {
					id := strOf(mapOf(item), "id")
					if id == "" {
						continue
					}
					msg, ms, merr := providerGET(ctx,
						"https://gmail.googleapis.com/gmail/v1/users/me/messages/"+url.PathEscape(id)+
							"?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date", token)
					if merr != nil || ms >= 300 {
						continue
					}
					mm := mapOf(msg)
					headers := map[string]string{}
					for _, h := range arrOf(mapOf(mm["payload"])["headers"]) {
						headers[strings.ToLower(strOf(mapOf(h), "name"))] = strOf(mapOf(h), "value")
					}
					lines = append(lines, "• "+headers["subject"]+" — "+headers["from"]+
						"\n  "+truncate(strOf(mm, "snippet"), 140))
				}
				body := strings.Join(lines, "\n")
				if body == "" {
					body = "No unread Gmail messages. Inbox clear."
				}
				writeJSON(w, 200, map[string]any{"ok": true, "title": "Gmail · unread",
					"summary": "Here is your recent unread Gmail. I can draft a reply for your approval; nothing sends.",
					"body":    body})
				return
			}
		}
		if token, _, err := validAccessToken(ctx, me.ID, oauthProviders["microsoft"]); err == nil {
			out, status, err := providerGET(ctx,
				"https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messages?$top=5&$filter=isRead%20eq%20false&$select=subject,from,receivedDateTime,bodyPreview", token)
			if err == nil && status < 300 {
				lines := []string{}
				for _, item := range arrOf(mapOf(out)["value"]) {
					mm := mapOf(item)
					from := strOf(mapOf(mapOf(mm["from"])["emailAddress"]), "address")
					lines = append(lines, "• "+strOf(mm, "subject")+" — "+from+
						"\n  "+truncate(strOf(mm, "bodyPreview"), 140))
				}
				body := strings.Join(lines, "\n")
				if body == "" {
					body = "No unread Outlook messages. Inbox clear."
				}
				writeJSON(w, 200, map[string]any{"ok": true, "title": "Outlook · unread",
					"summary": "Here is your recent unread Outlook mail. Drafts need your approval; nothing sends.",
					"body":    body})
				return
			}
		}
		if providerReady(oauthProviders["google"]) || providerReady(oauthProviders["microsoft"]) {
			connectionNotReady(w, r, "email", "google")
		} else {
			connectionNotReady(w, r, "email", "google")
		}
	case "calendar":
		if token, _, err := validAccessToken(ctx, me.ID, oauthProviders["google"]); err == nil {
			out, status, err := providerGET(ctx,
				"https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=8&singleEvents=true&orderBy=startTime&timeMin="+
					url.QueryEscape(time.Now().UTC().Format(time.RFC3339)), token)
			if err == nil && status < 300 {
				lines := []string{}
				for _, item := range arrOf(mapOf(out)["items"]) {
					mm := mapOf(item)
					start := strOf(mapOf(mm["start"]), "dateTime")
					if start == "" {
						start = strOf(mapOf(mm["start"]), "date")
					}
					lines = append(lines, "• "+strOf(mm, "summary")+" — "+start)
				}
				body := strings.Join(lines, "\n")
				if body == "" {
					body = "Nothing upcoming on your Google Calendar."
				}
				writeJSON(w, 200, map[string]any{"ok": true, "title": "Google Calendar",
					"summary": "Here is what is on your calendar:", "body": body})
				return
			}
		}
		if token, _, err := validAccessToken(ctx, me.ID, oauthProviders["microsoft"]); err == nil {
			out, status, err := providerGET(ctx,
				"https://graph.microsoft.com/v1.0/me/events?$top=8&$select=subject,start,end,location", token)
			if err == nil && status < 300 {
				lines := []string{}
				for _, item := range arrOf(mapOf(out)["value"]) {
					mm := mapOf(item)
					lines = append(lines, "• "+strOf(mm, "subject")+" — "+
						strOf(mapOf(mm["start"]), "dateTime"))
				}
				body := strings.Join(lines, "\n")
				if body == "" {
					body = "Nothing upcoming on your Outlook calendar."
				}
				writeJSON(w, 200, map[string]any{"ok": true, "title": "Outlook Calendar",
					"summary": "Here is what is on your calendar:", "body": body})
				return
			}
		}
		connectionNotReady(w, r, "calendar", "google")
	case "drive":
		token, _, err := validAccessToken(ctx, me.ID, oauthProviders["google"])
		if err != nil {
			connectionNotReady(w, r, "Drive files", "google")
			return
		}
		out, status, err := providerGET(ctx,
			"https://www.googleapis.com/drive/v3/files?pageSize=10&orderBy=modifiedTime%20desc&fields=files(name,mimeType,modifiedTime,webViewLink)", token)
		if err != nil || status >= 300 {
			writeJSON(w, 200, map[string]any{"ok": false, "needsReconnect": true,
				"message":  "Drive read failed. Your Google connection may need reconnecting.",
				"nextStep": "Open Connections and tap Check now, or Reconnect Google."})
			return
		}
		lines := []string{}
		for _, item := range arrOf(mapOf(out)["files"]) {
			mm := mapOf(item)
			lines = append(lines, "• "+strOf(mm, "name")+" — modified "+strOf(mm, "modifiedTime"))
		}
		body := strings.Join(lines, "\n")
		if body == "" {
			body = "No Drive files found."
		}
		writeJSON(w, 200, map[string]any{"ok": true, "title": "Google Drive · recent",
			"summary": "Your recent Drive files:", "body": body})
	case "github":
		token, _, err := validAccessToken(ctx, me.ID, oauthProviders["github"])
		if err != nil {
			connectionNotReady(w, r, "GitHub", "github")
			return
		}
		lines := []string{}
		if out, status, err := providerGET(ctx,
			"https://api.github.com/user/repos?per_page=8&sort=updated", token); err == nil && status < 300 {
			for _, item := range arrOf(out) {
				mm := mapOf(item)
				lines = append(lines, "• "+strOf(mm, "full_name")+" — updated "+strOf(mm, "updated_at"))
			}
		}
		if out, status, err := providerGET(ctx,
			"https://api.github.com/issues?filter=assigned&state=open&per_page=5", token); err == nil && status < 300 {
			issues := arrOf(out)
			if len(issues) > 0 {
				lines = append(lines, "Assigned open issues:")
				for _, item := range issues {
					mm := mapOf(item)
					lines = append(lines, "• "+strOf(mm, "title")+" — "+strOf(mm, "html_url"))
				}
			}
		}
		body := strings.Join(lines, "\n")
		if body == "" {
			writeJSON(w, 200, map[string]any{"ok": false, "needsReconnect": true,
				"message":  "GitHub read failed. Your connection may need reconnecting.",
				"nextStep": "Open Connections and tap Check now, or Reconnect GitHub."})
			return
		}
		writeJSON(w, 200, map[string]any{"ok": true, "title": "GitHub",
			"summary": "Your GitHub repositories and assigned issues:", "body": body})
	default:
		fail(w, 400, "invalid_kind", "kind must be email, calendar, drive or github.")
	}
}

func handleConnectionRoute(w http.ResponseWriter, r *http.Request, path string) {
	rest := strings.Trim(strings.TrimPrefix(path, "/api/connections/"), "/")
	if rest == "read" && r.Method == http.MethodGet {
		handleConnectionRead(w, r)
		return
	}
	parts := strings.Split(rest, "/")
	if len(parts) != 2 {
		fail(w, 404, "not_found", "Unknown connections endpoint.")
		return
	}
	p, ok := oauthProviders[parts[0]]
	if !ok {
		fail(w, 404, "unknown_provider", "Unknown account provider.")
		return
	}
	switch {
	case parts[1] == "start" && (r.Method == http.MethodPost || r.Method == http.MethodGet):
		handleConnectionStart(w, r, p)
	case parts[1] == "callback" && r.Method == http.MethodGet:
		handleConnectionCallback(w, r, p)
	case parts[1] == "disconnect" && r.Method == http.MethodPost:
		handleConnectionDisconnect(w, r, p)
	case parts[1] == "check" && r.Method == http.MethodPost:
		handleConnectionCheck(w, r, p)
	default:
		fail(w, 404, "not_found", "Unknown connections endpoint.")
	}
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
			"Cloud Browser needs the browser worker service. Deploy worker/ and set BROWSER_WORKER_URL and BROWSER_WORKER_TOKEN in Vercel. Scratch will not fake browsing.")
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
			"browserWorker": browserWorkerConfigured(), "research": true,
			"connectionsEncryption": connectionsKey() != nil,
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
	case strings.HasPrefix(path, "/api/connections/"):
		handleConnectionRoute(w, r, path)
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
