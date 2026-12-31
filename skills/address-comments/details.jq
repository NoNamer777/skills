# Print the details of a pull request's open feedback, one block per item.
#
# jq -r -n --arg author <login> \
#   --slurpfile reviews <reviews.json> --slurpfile threads <review-threads.json> \
#   --slurpfile comments <comments.json> [--arg url <url>] -f details.jq
#
# Takes the same files as summarize.jq. With --arg url, it prints only the
# item whose URL (a thread's first comment, a review, or a comment) matches.
# It leaves out resolved threads and the author's empty COMMENTED reviews.
# It leaves the state of the review skill out of each review's body.
#
# A block opens with a header line: the item's kind, URL, and where it sits.
# A thread adds its node id (for resolveReviewThread), its first comment's
# databaseId (for a reply), and the last lines of its diff hunk. Each comment
# or review then follows with its author, time, node id (for addReaction),
# the viewer's own reactions to it, and its body.

def pages(f): f[0][] | .data.repository.pullRequest;

def reactions:
  [ .reactionGroups[]? | select(.viewerHasReacted) | .content ]
  | if length == 0 then "none" else join(",") end;

def entry(time):
  "-- \(.author.login // "ghost") (\(.author.__typename // "?")) \(time) \(.id) your reactions: \(reactions)\n\(.body)";

def tail_lines(n): split("\n") | .[-n:] | join("\n");

def wanted: ($ARGS.named.url // null) as $u | $u == null or . == $u;

# Leaves out the state that the review skill keeps at the end of a summary.
def visible: (. // "") | sub("\\s*<!-- review-state:[0-9]+ [A-Za-z0-9+/=]+ -->\\s*$"; "");

( pages($reviews).reviews.nodes[]
  | .body |= visible
  | select((.author.login == $author and .state == "COMMENTED" and .body == "") | not)
  | select(.url | wanted)
  | "== review \(.state) \(.url)\n\(entry(.submittedAt))\n" ),
( pages($threads).reviewThreads.nodes[]
  | select(.isResolved | not)
  | select(.comments.nodes[0].url | wanted)
  | "== thread \(.comments.nodes[0].url)\n"
    + "at: \(.path):\(.line // .originalLine // "file")\(if .startLine then " (from \(.startLine))" else "" end)\(if .isOutdated then " outdated" else "" end)\n"
    + "thread id: \(.id)  first comment databaseId: \(.comments.nodes[0].databaseId)\n"
    + "hunk tail:\n\(.comments.nodes[0].diffHunk // "" | tail_lines(6))\n"
    + ([.comments.nodes[] | entry(.createdAt)] | join("\n")) + "\n" ),
( pages($comments).comments.nodes[]
  | select(.url | wanted)
  | "== comment \(.url)\n\(entry(.createdAt))\n" )
