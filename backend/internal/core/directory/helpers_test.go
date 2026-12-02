package directory_test

import (
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/testapi"
)

const testPassword = testapi.Password

// Valid CNPJs: numeric and the alphanumeric example published by the Receita Federal.
const (
	numericCNPJ      = "11222333000181"
	alphanumericCNPJ = "12ABC34501DE35"
)

var (
	id    = testapi.ID
	names = testapi.Names
)

type testEnv struct{ *testapi.Env }

func newTestEnv(t *testing.T, extra func(a *auth.Handler, r chi.Router)) *testEnv {
	t.Helper()
	return &testEnv{testapi.New(t, extra)}
}
