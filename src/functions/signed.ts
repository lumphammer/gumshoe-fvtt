/** A modifier with its sign: "+2", "-1", "+0" */
export function signed(amount: number): string {
  return amount < 0 ? `${amount}` : `+${amount}`;
}
