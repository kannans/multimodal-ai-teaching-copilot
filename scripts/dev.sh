#!/usr/bin/env bash
# Start, stop, and verify all copilot services with one command.
#
# Usage:
#   ./scripts/dev.sh start    # start all services
#   ./scripts/dev.sh stop     # stop all services
#   ./scripts/dev.sh restart  # stop then start
#   ./scripts/dev.sh status   # health checks
#   ./scripts/dev.sh verify   # health checks + smoke e2e
#
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_DIR="$ROOT_DIR/.dev"
PID_FILE="$RUN_DIR/pids"
LOG_DIR="$RUN_DIR/logs"

ORCHESTRATOR_PORT="${ORCHESTRATOR_PORT:-8001}"
REVIEW_PORT="${REVIEW_PORT:-8002}"
VOICE_PORT="${VOICE_PORT:-8003}"
GATEWAY_PORT="${API_GATEWAY_PORT:-8000}"
DASHBOARD_PORT="${DASHBOARD_PORT:-5173}"
ADMIN_DASHBOARD_PORT="${ADMIN_DASHBOARD_PORT:-5174}"

load_env() {
  if [[ -f "$ROOT_DIR/.env" ]]; then
    set -a
    # shellcheck disable=SC1091
    source "$ROOT_DIR/.env"
    set +a
  fi
  ORCHESTRATOR_DB_PATH="${ORCHESTRATOR_DB_PATH:-data/orchestrator.db}"
  RAG_INDEX_PATH="${RAG_INDEX_PATH:-data/processed/rag_index.json}"
  LLM_PROVIDER="${LLM_PROVIDER:-local}"
  LLM_ENDPOINT="${LLM_ENDPOINT:-http://localhost:11434/v1}"
  LLM_MODEL="${LLM_MODEL:-llama3.2}"
  LLM_TIMEOUT_SECONDS="${LLM_TIMEOUT_SECONDS:-60}"
}

ensure_dirs() {
  mkdir -p "$RUN_DIR" "$LOG_DIR"
  touch "$PID_FILE"
}

record_pid() {
  echo "$1" >> "$PID_FILE"
  disown "$1" 2>/dev/null || true
}

port_in_use() {
  local port="$1"
  lsof -iTCP:"$port" -sTCP:LISTEN -t >/dev/null 2>&1
}

kill_port() {
  local port="$1"
  local pids
  pids="$(lsof -iTCP:"$port" -sTCP:LISTEN -t 2>/dev/null || true)"
  if [[ -n "$pids" ]]; then
    echo "$pids" | xargs kill -9 2>/dev/null || true
  fi
}

stop_all() {
  ensure_dirs
  echo "Stopping copilot services..."

  if [[ -s "$PID_FILE" ]]; then
    while read -r pid; do
      [[ -z "$pid" ]] && continue
      if kill -0 "$pid" 2>/dev/null; then
        kill "$pid" 2>/dev/null || true
        # Also stop child processes (npm/tsx/vite trees)
        pkill -P "$pid" 2>/dev/null || true
      fi
    done < "$PID_FILE"
  fi

  : > "$PID_FILE"

  for port in "$ORCHESTRATOR_PORT" "$REVIEW_PORT" "$VOICE_PORT" "$GATEWAY_PORT" "$DASHBOARD_PORT" "$ADMIN_DASHBOARD_PORT"; do
    kill_port "$port"
  done

  echo "All services stopped."
}

wait_for_url() {
  local url="$1"
  local name="$2"
  local attempts="${3:-30}"

  for _ in $(seq 1 "$attempts"); do
    if curl -sf "$url" >/dev/null 2>&1; then
      echo "  OK  $name"
      return 0
    fi
    sleep 1
  done

  echo "  FAIL $name (timeout waiting for $url)" >&2
  return 1
}

start_all() {
  load_env
  ensure_dirs

  if port_in_use "$ORCHESTRATOR_PORT" || port_in_use "$GATEWAY_PORT"; then
    echo "Services may already be running. Use './scripts/dev.sh stop' first or './scripts/dev.sh restart'."
    exit 1
  fi

  echo "Starting copilot services..."
  : > "$PID_FILE"

  cd "$ROOT_DIR/services/lesson-orchestrator"
  ORCHESTRATOR_DB_PATH="$ROOT_DIR/$ORCHESTRATOR_DB_PATH" \
  RAG_INDEX_PATH="$ROOT_DIR/$RAG_INDEX_PATH" \
  LLM_PROVIDER="$LLM_PROVIDER" \
  LLM_ENDPOINT="$LLM_ENDPOINT" \
  LLM_MODEL="$LLM_MODEL" \
  LLM_TIMEOUT_SECONDS="$LLM_TIMEOUT_SECONDS" \
  nohup python3 -m uvicorn src.app:app --host 127.0.0.1 --port "$ORCHESTRATOR_PORT" \
    > "$LOG_DIR/orchestrator.log" 2>&1 &
  record_pid "$!"
  echo "  started orchestrator (:$ORCHESTRATOR_PORT)"

  cd "$ROOT_DIR/services/review-engine"
  nohup python3 -m uvicorn src.app:app --host 127.0.0.1 --port "$REVIEW_PORT" \
    > "$LOG_DIR/review-engine.log" 2>&1 &
  record_pid "$!"
  echo "  started review-engine (:$REVIEW_PORT)"

  cd "$ROOT_DIR/services/voice-runtime"
  nohup python3 -m uvicorn src.app:app --host 127.0.0.1 --port "$VOICE_PORT" \
    > "$LOG_DIR/voice-runtime.log" 2>&1 &
  record_pid "$!"
  echo "  started voice-runtime (:$VOICE_PORT)"

  echo "Waiting for Python services..."
  wait_for_url "http://127.0.0.1:$ORCHESTRATOR_PORT/health" "orchestrator"
  wait_for_url "http://127.0.0.1:$REVIEW_PORT/health" "review-engine"
  wait_for_url "http://127.0.0.1:$VOICE_PORT/health" "voice-runtime"

  cd "$ROOT_DIR"
  nohup bash -c "API_GATEWAY_PORT=$GATEWAY_PORT npm --workspace apps/api-gateway run dev" > "$LOG_DIR/api-gateway.log" 2>&1 &
  record_pid "$!"
  echo "  started api-gateway (:$GATEWAY_PORT)"

  wait_for_url "http://127.0.0.1:$GATEWAY_PORT/health" "api-gateway"

  nohup bash -c "VITE_API_BASE_URL=http://127.0.0.1:$GATEWAY_PORT npm --workspace apps/teacher-dashboard run dev < /dev/null" > "$LOG_DIR/dashboard.log" 2>&1 &
  record_pid "$!"
  echo "  started teacher-dashboard (:$DASHBOARD_PORT)"

  if ! wait_for_url "http://127.0.0.1:$DASHBOARD_PORT" "teacher-dashboard" 60; then
    echo "  WARN teacher-dashboard may still be starting — check $LOG_DIR/dashboard.log"
  fi

  nohup bash -c "VITE_API_BASE_URL=http://127.0.0.1:$GATEWAY_PORT ADMIN_DASHBOARD_PORT=$ADMIN_DASHBOARD_PORT npm --workspace apps/admin-dashboard run dev < /dev/null" > "$LOG_DIR/admin-dashboard.log" 2>&1 &
  record_pid "$!"
  echo "  started admin-dashboard (:$ADMIN_DASHBOARD_PORT)"

  if ! wait_for_url "http://127.0.0.1:$ADMIN_DASHBOARD_PORT" "admin-dashboard" 60; then
    echo "  WARN admin-dashboard may still be starting — check $LOG_DIR/admin-dashboard.log"
  fi

  echo ""
  echo "All services running."
  echo "  Teacher UI: http://localhost:$DASHBOARD_PORT"
  echo "  Admin UI:   http://localhost:$ADMIN_DASHBOARD_PORT"
  echo "  Gateway:    http://localhost:$GATEWAY_PORT"
  echo "  Logs:       $LOG_DIR/"
  echo ""
  echo "Verify:  ./scripts/dev.sh status"
  echo "Stop:    ./scripts/dev.sh stop"
}

detect_lan_ip() {
  local ip
  ip="$(ipconfig getifaddr en0 2>/dev/null || true)"
  if [[ -z "$ip" ]]; then
    ip="$(ipconfig getifaddr en1 2>/dev/null || true)"
  fi
  if [[ -z "$ip" ]]; then
    ip="$(ifconfig 2>/dev/null | awk '/inet /{print $2}' | grep -v '^127\.' | head -n1 || true)"
  fi
  echo "$ip"
}

share_dashboard() {
  load_env
  ensure_dirs

  if ! port_in_use "$GATEWAY_PORT"; then
    echo "api-gateway is not running. Start the stack first: ./scripts/dev.sh start"
    exit 1
  fi

  local lan_ip="${DASHBOARD_LAN_IP:-$(detect_lan_ip)}"
  if [[ -z "$lan_ip" ]]; then
    echo "Could not auto-detect a LAN IP. Find yours (Wi-Fi settings or 'ifconfig') and re-run:"
    echo "  DASHBOARD_LAN_IP=<your-ip> ./scripts/dev.sh share"
    exit 1
  fi

  echo "Restarting dashboard in LAN-share mode (IP: $lan_ip)..."
  kill_port "$DASHBOARD_PORT"

  cd "$ROOT_DIR"
  nohup bash -c "VITE_DEV_HOST=0.0.0.0 VITE_API_BASE_URL=http://$lan_ip:$GATEWAY_PORT npm --workspace apps/teacher-dashboard run dev < /dev/null" \
    > "$LOG_DIR/dashboard.log" 2>&1 &
  record_pid "$!"

  wait_for_url "http://127.0.0.1:$DASHBOARD_PORT" "teacher-dashboard" 60

  echo ""
  echo "Share this link with pilot participants on the SAME Wi-Fi/network:"
  echo ""
  echo "  http://$lan_ip:$DASHBOARD_PORT"
  echo ""
  echo "They can use the copilot, then click 'Usability Survey' to submit real feedback,"
  echo "which shows up immediately in the Reports tab's SUS chart."
  echo ""
  echo "Notes:"
  echo "  - macOS may prompt 'Allow incoming connections' for node — click Allow."
  echo "  - This only works for devices on the same local network, not the wider internet."
  echo "  - Run './scripts/dev.sh stop' (or 'restart') to return to localhost-only mode."
}

check_health() {
  load_env
  local failed=0

  echo "Health checks:"
  for entry in \
    "orchestrator|http://127.0.0.1:$ORCHESTRATOR_PORT/health" \
    "review-engine|http://127.0.0.1:$REVIEW_PORT/health" \
    "voice-runtime|http://127.0.0.1:$VOICE_PORT/health" \
    "api-gateway|http://127.0.0.1:$GATEWAY_PORT/health" \
    "teacher-dashboard|http://127.0.0.1:$DASHBOARD_PORT" \
    "admin-dashboard|http://127.0.0.1:$ADMIN_DASHBOARD_PORT"; do
    name="${entry%%|*}"
    url="${entry#*|}"
    if curl -sf "$url" >/dev/null 2>&1; then
      echo "  OK  $name ($url)"
    else
      echo "  FAIL $name ($url)"
      failed=1
    fi
  done

  return "$failed"
}

verify_all() {
  if ! check_health; then
    echo ""
    echo "Some services are down. Start with: ./scripts/dev.sh start"
    return 1
  fi

  echo ""
  echo "Running smoke e2e..."
  BASE_URL="http://127.0.0.1:$GATEWAY_PORT" "$ROOT_DIR/scripts/smoke_e2e.sh"
  echo ""
  echo "Verification passed."
}

usage() {
  cat <<EOF
Usage: ./scripts/dev.sh <command>

Commands:
  start     Start all services in the background
  stop      Stop all services
  restart   Stop then start all services
  status    Check health of all services
  verify    Health checks + smoke e2e test
  share     Restart dashboard on your LAN IP so others can give feedback

Examples:
  ./scripts/dev.sh start
  ./scripts/dev.sh verify
  ./scripts/dev.sh share
  ./scripts/dev.sh stop

Logs: .dev/logs/
EOF
}

main() {
  local cmd="${1:-}"

  case "$cmd" in
    start)
      start_all
      ;;
    stop)
      stop_all
      ;;
    restart)
      stop_all
      sleep 1
      start_all
      ;;
    status)
      check_health
      ;;
    verify)
      verify_all
      ;;
    share)
      share_dashboard
      ;;
    *)
      usage
      exit 1
      ;;
  esac
}

main "$@"
