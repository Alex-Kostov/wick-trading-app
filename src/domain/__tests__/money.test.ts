import { parseCents, percent, plain, signedPercent, signedUsd, toKeypad, usd } from '../money';

describe('formatting', () => {
  it('groups thousands and always shows two decimals', () => {
    expect(usd(0)).toBe('$0.00');
    expect(usd(5)).toBe('$0.05');
    expect(usd(100_000)).toBe('$1,000.00');
    expect(usd(123_456_789)).toBe('$1,234,567.89');
    expect(plain(18_420)).toBe('184.20');
  });

  it('uses a real minus sign', () => {
    expect(usd(-1_234)).toBe('−$12.34');
    expect(signedUsd(-1_234)).toBe('−$12.34');
  });

  it('always signs gains and losses', () => {
    expect(signedUsd(1_234)).toBe('+$12.34');
    expect(signedUsd(0)).toBe('+$0.00');
    expect(signedUsd(-0.2)).toBe('+$0.00');
    expect(signedPercent(0.02418)).toBe('+2.42%');
    expect(signedPercent(-0.0304)).toBe('−3.04%');
    expect(signedPercent(12.5, 1)).toBe('+1,250.0%');
  });

  it('rounds only when showing', () => {
    expect(plain(15_654.6)).toBe('156.55');
    expect(percent(0.0419, 1)).toBe('4.2');
    expect(percent(0.5, 0)).toBe('50');
  });
});

describe('keypad text', () => {
  it.each([
    ['', 0],
    ['.', 0],
    ['0.', 0],
    ['.5', 50],
    ['176', 17_600],
    ['176.', 17_600],
    ['176.5', 17_650],
    ['176.05', 17_605],
    ['1.15', 115],
    ['abc', 0],
  ])('%j is %i cents', (text, cents) => {
    expect(parseCents(text)).toBe(cents);
  });

  it('writes a price the keypad can edit', () => {
    expect(toKeypad(123_450)).toBe('1234.50');
    expect(parseCents(toKeypad(123_450))).toBe(123_450);
  });
});
