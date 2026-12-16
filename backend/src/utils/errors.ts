export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly messageBn?: string;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    messageBn?: string
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.messageBn = messageBn;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}
