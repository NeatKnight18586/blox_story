#!/usr/bin/env bash
# Sets the repo-local git identity to the owner (never global). Idempotent, always exits 0.
N="NeatKnight18586"; E="276792142+NeatKnight18586@users.noreply.github.com"
git config --local user.name "$N" 2>/dev/null
git config --local user.email "$E" 2>/dev/null
echo "identity: $N $E"
exit 0
