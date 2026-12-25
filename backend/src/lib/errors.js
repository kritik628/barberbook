// An error we expect (wrong password, slot taken...). It carries an HTTP status code.
class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = { AppError };
