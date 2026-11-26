# Run this first in every terminal session:  source env.sh
PROJECT="$(cd "$(dirname "${BASH_SOURCE[0]:-${(%):-%x}}")" && pwd)"
export REMOTION_TMP="${REMOTION_TMP:-$PROJECT/../remotion-tmp}"
mkdir -p "$REMOTION_TMP"
export TMPDIR="$REMOTION_TMP" TEMP="$REMOTION_TMP" TMP="$REMOTION_TMP"
[ -f "$PROJECT/.venv/bin/activate" ] && source "$PROJECT/.venv/bin/activate"
