/** Juice's 180 ms label handoff and 250 ms CSS fade, with cancellable frame-clock scheduling. */
export class ObjectCaption {
  private current = '';
  private next = '';
  private deadline = 0;
  private fading = false;

  update(name: string, now: number, reduced = false) {
    if (name !== this.next) {
      this.next = name;
      this.deadline = now + 180;
      this.fading = true;
    }
    if (!name || reduced || (this.fading && now >= this.deadline)) {
      this.current = name;
      this.fading = false;
    }
    return {text: this.current, opacity: !name || this.fading ? 0 : 1};
  }
}
