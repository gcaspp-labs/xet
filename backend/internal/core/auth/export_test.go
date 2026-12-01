package auth

// PasswordChecks returns how many passwords this service compared. It exists
// only for the tests: it proves the login limit is not bypassed by simultaneous
// attempts (#551).
func (s *Service) PasswordChecks() int64 {
	return s.passwordChecks.Load()
}

// SetPasswordCheck replaces the password comparison. It exists only for the
// tests: they hold the check to measure how many logins use the database at the
// same time (#555).
func (s *Service) SetPasswordCheck(check func(hash, password []byte) error) {
	s.compareHash = check
}

// WithLoginWaitStarted sets a hook the service calls as soon as a login starts
// waiting for a free slot. It exists only for the tests: they wait for this
// signal, instead of a fixed delay, to know the login is queued (#555).
func WithLoginWaitStarted(started func()) Option {
	return func(s *Service) { s.loginWaitStarted = started }
}
