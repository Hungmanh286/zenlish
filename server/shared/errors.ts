/** Lỗi do dữ liệu người gọi gửi lên sai. Error handler ở server/index.ts đổi thành HTTP 400. */
export class BadRequest extends Error {}
