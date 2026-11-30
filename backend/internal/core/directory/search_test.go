package directory_test

import (
	"fmt"
	"net/url"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func TestDirectorySearch(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	token := e.Login("admin@exemplo.com", testPassword)
	itu := e.Organization(token, "Prefeitura de Itu", numericCNPJ)
	salto := e.Organization(token, "Câmara Municipal de Salto", alphanumericCNPJ)
	e.Organization(token, "Fundo 100% Educação", "")
	contab := e.Sector("Contabilidade")
	e.Contact(token, "Maria Souza", "5511988880001", itu, contab.ID)
	e.Contact(token, "José Pereira", "5511977770002", itu, contab.ID)
	e.Contact(token, "Ana Salto", "5519966660003", salto, contab.ID)

	search := func(path, q string) []string {
		t.Helper()
		return names(e.DoPageItems(path+"?q="+url.QueryEscape(q), token))
	}
	contactCases := []struct {
		q    string
		want []string
	}{
		{"", []string{"Ana Salto", "José Pereira", "Maria Souza"}},
		{"souza", []string{"Maria Souza"}},                      // nome do contato, parcial e sem diferenciar maiúsculas
		{"prefeitura", []string{"José Pereira", "Maria Souza"}}, // nome do órgão
		{"salto", []string{"Ana Salto"}},                        // contato e órgão com o mesmo termo, sem repetir
		{"(11) 98888", []string{"Maria Souza"}},                 // telefone formatado e parcial
		{"7777", []string{"José Pereira"}},                      // trecho do telefone
		{"5511", []string{"José Pereira", "Maria Souza"}},
		{"11.222.333/0001-81", []string{"José Pereira", "Maria Souza"}}, // CNPJ formatado
		{"12.abc.345", []string{"Ana Salto"}},                           // CNPJ alfanumérico parcial, em minúsculas
		{"jose pereira", []string{"José Pereira"}},                      // sem acentos
		{"CÂMARA", []string{"Ana Salto"}},                               // nome do órgão, maiúsculas acentuadas
		{"camara municipal", []string{"Ana Salto"}},
		{"%", nil}, // curingas do LIKE são texto comum
		{"_", nil},
		{"inexistente", nil},
	}
	for _, tc := range contactCases {
		got := search("/api/contacts", tc.q)
		if fmt.Sprint(got) != fmt.Sprint(tc.want) {
			t.Errorf("contacts q=%q: got %v, want %v", tc.q, got, tc.want)
		}
	}

	orgCases := []struct {
		q    string
		want []string
	}{
		{"", []string{"Câmara Municipal de Salto", "Fundo 100% Educação", "Prefeitura de Itu"}},
		{"municipal", []string{"Câmara Municipal de Salto"}},
		{"camara", []string{"Câmara Municipal de Salto"}},
		{"EDUCAÇÃO", []string{"Fundo 100% Educação"}},
		{"educacao", []string{"Fundo 100% Educação"}},
		{"112223330001", []string{"Prefeitura de Itu"}},
		{"12ABC34501DE35", []string{"Câmara Municipal de Salto"}},
		{"100%", []string{"Fundo 100% Educação"}},
		{"souza", nil}, // nome de contato não encontra órgão
	}
	for _, tc := range orgCases {
		got := search("/api/organizations", tc.q)
		if fmt.Sprint(got) != fmt.Sprint(tc.want) {
			t.Errorf("organizations q=%q: got %v, want %v", tc.q, got, tc.want)
		}
	}
}

// A busca de órgãos aceita palavras de campos diferentes: cada palavra precisa
// aparecer no nome do órgão, no município ou no CNPJ, em qualquer ordem.
func TestOrganizationSearchByWords(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	token := e.Login("admin@exemplo.com", testPassword)
	e.OrganizationIn(token, "Câmara Municipal", "", "Jales")
	e.OrganizationIn(token, "Câmara dos Vereadores", "", "Salto")
	e.OrganizationIn(token, "Prefeitura Municipal", alphanumericCNPJ, "Jales")

	search := func(q string) []string {
		t.Helper()
		return names(e.DoPageItems("/api/organizations?q="+url.QueryEscape(q), token))
	}
	cases := []struct {
		q    string
		want []string
	}{
		{"câmara jales", []string{"Câmara Municipal"}},      // nome + município
		{"jales câmara", []string{"Câmara Municipal"}},      // a ordem das palavras não importa
		{"camara jales", []string{"Câmara Municipal"}},      // sem acento
		{"CÂMARA JALES", []string{"Câmara Municipal"}},      // maiúsculas acentuadas
		{"câmara salto", []string{"Câmara dos Vereadores"}}, // outro município
		{"municipal jales", []string{"Câmara Municipal", "Prefeitura Municipal"}},
		{"prefeitura 12abc345", []string{"Prefeitura Municipal"}},         // nome + trecho do CNPJ
		{"12ABC34501DE35 jales", []string{"Prefeitura Municipal"}},        // CNPJ inteiro + município
		{"camara", []string{"Câmara dos Vereadores", "Câmara Municipal"}}, // uma palavra só
		{"câmara vinhedo", nil},                                           // uma palavra que não aparece em nenhum campo zera
		{"câmara jales salto", nil},
	}
	for _, tc := range cases {
		got := search(tc.q)
		if fmt.Sprint(got) != fmt.Sprint(tc.want) {
			t.Errorf("organizations q=%q: got %v, want %v", tc.q, got, tc.want)
		}
	}
}

// Os municípios vêm da migração: os 645 de São Paulo, com o código AUDESP de 4
// dígitos, e só supervisor e administrador os leem, para o formulário de órgão.
