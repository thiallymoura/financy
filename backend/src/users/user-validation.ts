import { postgresText } from '../common/validate-input.js';

export const fullNameSchema = postgresText.trim().refine((name) => {
  const length = [...name].length;
  return length >= 1 && length <= 120;
});
