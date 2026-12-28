// The arena's shared mutable state. A module cannot assign another module's variable, so every value
// that changes after load lives here as a property of S. Presentation state only: no game rule.

export const S = {};
