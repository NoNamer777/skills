# Summarize a pull request's reviews and review threads, one line each.
#
# jq -r -n --arg author <login> \
#   --slurpfile reviews <reviews.json> --slurpfile threads <threads.json> \
#   -f summarize.jq
#
# Each file holds the `gh api graphql --paginate --slurp` output of the query
# of the same name. A thread line carries its path, its line (the original
# line when an outdated thread has none), its flags, how many comments it has,
# who wrote the last one, and the first comment's URL. A review line carries
# its state, author, and URL. The author's empty COMMENTED reviews are left
# out, since GitHub files one for every thread reply the author posts.

def pages(f): f[0][] | .data.repository.pullRequest;

def flags:
  [ if .isResolved then "resolved" else empty end,
    if .isOutdated then "outdated" else empty end ]
  | if length == 0 then "open" else join(",") end;

( pages($reviews).reviews.nodes[]
  | select((.author.login == $author and .state == "COMMENTED" and .body == "") | not)
  | "review\t\(.state)\t\(.author.login // "ghost")\t\(.url)" ),
( pages($threads).reviewThreads.nodes[]
  | (.comments.nodes | last) as $last
  | "thread\t\(.path):\(.line // .originalLine // "file")\t\(flags)\t\(.comments.totalCount) comments\tlast: \($last.author.login // "ghost")\t\(.comments.nodes[0].url)" )
