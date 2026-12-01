package auth

// PasswordChecks returns how many passwords this service compared. It exists
// only for the tests: it proves the login limit is not bypassed by simultaneous
// attempts (#551).
func (s *Service) PasswordChecks() int64 {
	return s.passwordChecks.Load()
}
