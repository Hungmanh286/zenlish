/**
 * Dự án chưa cài `@types/react`, nên TypeScript coi mọi thứ của React là `any`
 * và không biết thuộc tính đặc biệt `key` (vd `<Item key={id} />`) hợp lệ với
 * mọi component. Khai báo tối thiểu này cho phép `key`.
 * Nếu sau này cài `@types/react` thì xoá file này.
 */
declare namespace JSX {
  interface IntrinsicAttributes {
    key?: string | number | null;
  }
}
