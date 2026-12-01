#!/bin/sh
# Stop a worker and its FFmpeg/Python children before discarding the partial output.
case "$1" in ''|*[!0-9]*) exit 2;; esac
stop_tree() {
  kill -STOP "$1" 2>/dev/null || return 0
  for child in $(/usr/bin/pgrep -P "$1"); do stop_tree "$child"; done
  kill -TERM "$1" 2>/dev/null || :
  kill -CONT "$1" 2>/dev/null || :
}
stop_tree "$1"
