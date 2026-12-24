import { describe, expect, it } from 'vitest';
import { suggestEmail } from '../../site/email';

describe('e-posta düzeltme önerisi', () => {
  it('sık yapılan yazım hatalarını bulur', () => {
    expect(suggestEmail('ali@gmial.com')).toBe('ali@gmail.com');
    expect(suggestEmail('ali@gmail.con')).toBe('ali@gmail.com');
    expect(suggestEmail('ali@hotmal.com')).toBe('ali@hotmail.com');
  });
  it('doğru ve kurumsal adreslere karışmaz', () => {
    for (const e of ['ali@gmail.com', 'ali@mail.com', 'ali@ymail.com', 'ali@outlook.com.tr', 'ali@itu.edu.tr', 'ali@gxreplay.com', 'ali', 'ali@', 'ali@gmail']) expect(suggestEmail(e)).toBeNull();
  });
});
