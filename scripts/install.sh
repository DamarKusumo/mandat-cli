#!/usr/bin/env sh
set -eu

# Minimal one-liner installer foundation for Linux/macOS.
# Expected usage:
#   curl -fsSL <url>/install.sh | sh

REPO_OWNER="YOUR_GITHUB_OWNER"
REPO_NAME="mandatcli"
SERVICE_NAME="mandatcli-agent"
INSTALL_DIR="/usr/local/bin"

OS="$(uname -s)"
ARCH="$(uname -m)"

case "$OS" in
  Linux) OS_TAG="linux" ;;
  Darwin) OS_TAG="darwin" ;;
  *)
    echo "Unsupported OS: $OS"
    exit 1
    ;;
esac

case "$ARCH" in
  x86_64|amd64) ARCH_TAG="x64" ;;
  aarch64|arm64) ARCH_TAG="arm64" ;;
  *)
    echo "Unsupported architecture: $ARCH"
    exit 1
    ;;
esac

BIN_NAME="mandatcli-agent-${OS_TAG}-${ARCH_TAG}"
DOWNLOAD_URL="https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/latest/download/${BIN_NAME}"
TARGET_PATH="${INSTALL_DIR}/mandatcli-agent"

echo "Downloading ${BIN_NAME}..."
curl -fsSL "$DOWNLOAD_URL" -o /tmp/mandatcli-agent
chmod +x /tmp/mandatcli-agent

echo "Installing to ${TARGET_PATH}..."
  if [ "$(id -u)" -ne 0 ]; then
    sudo mv /tmp/mandatcli-agent "$TARGET_PATH"
  else
    mv /tmp/mandatcli-agent "$TARGET_PATH"
  fi

if [ "$OS_TAG" = "linux" ] && command -v systemctl >/dev/null 2>&1; then
  SERVICE_FILE="/etc/systemd/system/${SERVICE_NAME}.service"
  SERVICE_CONTENT="[Unit]
Description=MandatCLI Agent
After=network.target

[Service]
Type=simple
Environment=MANDATCLI_AUTH_TOKEN=change_me
Environment=MANDATCLI_PORT=8787
WorkingDirectory=$(pwd)
ExecStart=${TARGET_PATH}
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target"

  echo "Configuring systemd service..."
  if [ "$(id -u)" -ne 0 ]; then
    printf "%s\n" "$SERVICE_CONTENT" | sudo tee "$SERVICE_FILE" >/dev/null
    sudo systemctl daemon-reload
    sudo systemctl enable "$SERVICE_NAME"
    sudo systemctl restart "$SERVICE_NAME"
  else
    printf "%s\n" "$SERVICE_CONTENT" >"$SERVICE_FILE"
    systemctl daemon-reload
    systemctl enable "$SERVICE_NAME"
    systemctl restart "$SERVICE_NAME"
  fi

  echo "Service installed: ${SERVICE_NAME}"
fi

echo "Done. Set MANDATCLI_AUTH_TOKEN and place mandatcli.yml in the service working directory."
