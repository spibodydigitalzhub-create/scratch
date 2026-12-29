// Local development server only. Not used by Vercel.
// Run from repo root: go run ./dev  then open http://localhost:8080
package main

import (
	"log"
	"net/http"
	"os"
	"strings"

	handler "scratch-public/api"
)

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	mux := http.NewServeMux()
	mux.HandleFunc("/api/", handler.Handler)
	mux.Handle("/", http.FileServer(http.Dir(".")))
	log.Printf("Scratch Public local server http://localhost:%s", port)
	srv := &http.Server{Addr: ":" + port, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/api/") {
			handler.Handler(w, r)
			return
		}
		mux.ServeHTTP(w, r)
	})}
	log.Fatal(srv.ListenAndServe())
}
