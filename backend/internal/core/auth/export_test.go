package auth

func (s *Service) PasswordChecks() int64 {
	return s.passwordChecks.Load()
}

func (s *Service) SetPasswordCheck(check func(hash, password []byte) error) {
	s.compareHash = check
}

func WithLoginWaitStarted(started func()) Option {
	return func(s *Service) { s.loginWaitStarted = started }
}
