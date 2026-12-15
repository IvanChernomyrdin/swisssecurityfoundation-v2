package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestConvert(t *testing.T) {
	valid := coin{Symbol: "btc", Name: "Bitcoin", Price: "50123.1200", Updated: time.Now()}
	valid.Curve.Price = []float64{-2, 0}
	for i := 1; i <= 180; i++ {
		valid.Curve.Price = append(valid.Curve.Price, float64(i))
	}
	input := []coin{valid, valid}
	for _, symbol := range []string{"USD", "Chf", "EUR", "BTC/X", ""} {
		other := valid
		other.Symbol = symbol
		input = append(input, other)
	}
	q := convert(input)
	if len(q) != 1 || q[0].Symbol != "BTC" || q[0].Price.String() != "50123.1200" || len(q[0].History) != 168 || q[0].History[0] != 13 || q[0].History[167] != 180 {
		t.Fatal(q)
	}
}
func TestInvalidData(t *testing.T) {
	for _, price := range []string{"-1", "0", "invalid", "1e500"} {
		if len(convert([]coin{{Symbol: "eth", Price: json.Number(price), Updated: time.Now()}})) != 0 {
			t.Fatal(price)
		}
	}
	if len(convert([]coin{{Symbol: "eth", Price: "10"}})) != 0 {
		t.Fatal("missing timestamp")
	}
	if store(context.Background(), nil, "crypto", nil) == nil {
		t.Fatal("empty snapshot must be rejected")
	}
}
func TestReadOnly(t *testing.T) {
	w := httptest.NewRecorder()
	routes(nil).ServeHTTP(w, httptest.NewRequest(http.MethodPost, "/v1/markets", nil))
	if w.Code != http.StatusMethodNotAllowed {
		t.Fatal(w.Code)
	}
}
