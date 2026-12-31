# Summarize a pull request's reviews, review threads, and conversation
# comments, one line each.
#
# jq -r -n --arg author <login> \
#   --slurpfile reviews <reviews.json> --slurpfile threads <review-threads.json> \
#   --slurpfile comments <comments.json> -f summarize.jq
#
# Each file holds the `gh api graphql --paginate --slurp` output of the query
# of the same name. A thread line carries its path, its line (the original
# line when an outdated thread has none), its flags, how many comments it has,
# who wrote the last one, and the first comment's URL. A review line carries
# its state, author, flags, and URL; a comment line its author, flags, and URL.
# The author's empty COMMENTED reviews are left out, since GitHub files one for
# every thread reply the author posts. A review that holds only the state of the
# review skill counts as empty.
#
# The `reacted` flag marks a review or comment the viewer (the author running
# the query) reacted to, and a thread whose last comment by someone else the
# viewer reacted to: feedback the author already handled.

def pages(f): f[0][] | .data.repository.pullRequest;

def reacted: any(.reactionGroups[]?; .viewerHasReacted);

def flags(list): list | if length == 0 then "open" else join(",") end;

# Leaves out the state that the review skill keeps at the end of a summary.
def visible: (. // "") | sub("\\s*<!-- review-state:[0-9]+ [A-Za-z0-9+/=]+ -->\\s*$"; "");

( pages($reviews).reviews.nodes[]
  | .body |= visible
  | select((.author.login == $author and .state == "COMMENTED" and .body == "") | not)
  | "review\t\(.state)\t\(.author.login // "ghost")\t\(flags([if reacted then "reacted" else empty end]))\t\(.url)" ),
( pages($threads).reviewThreads.nodes[]
  | (.comments.nodes | last) as $last
  | ([.comments.nodes[] | select(.author.login != $author)] | last) as $feedback
  | flags([ if .isResolved then "resolved" else empty end,
            if .isOutdated then "outdated" else empty end,
            if ($feedback != null) and ($feedback | reacted) then "reacted" else empty end ]) as $flags
  | "thread\t\(.path):\(.line // .originalLine // "file")\t\($flags)\t\(.comments.totalCount) comments\tlast: \($last.author.login // "ghost")\t\(.comments.nodes[0].url)" ),
( pages($comments).comments.nodes[]
  | "comment\t\(.author.login // "ghost")\t\(flags([if reacted then "reacted" else empty end]))\t\(.url)" )
