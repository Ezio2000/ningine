// Crowd control and exposure — the states that take a target's turn away or thin its defences. They are plain fields on the target
// (stunT/stunBy, dsK/dsT/hinderBy, vulnEl/vulnT), so anything that moves can carry them; the target's own update counts them down.

/** it cannot act for `t` seconds; a longer hold is not cut short. by: who did it */
export function stun(target, t, by) { if (t > target.stunT) { target.stunT = t; target.stunBy = by; } }
/** its pace drops to `k` for `t` seconds. A stronger drag already on it stays, unless this one takes over */
export function hinder(target, k, t, takeOver, by) { target.dsK = takeOver ? k : Math.min(target.dsK ?? 1, k); target.dsT = t; target.hinderBy = by; }
/** it takes more of element `el` until the clock reads `until` */
export function expose(target, el, until) { target.vulnEl = el; target.vulnT = until; }
