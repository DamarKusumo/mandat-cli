export interface Command {
  id: string;
  name: string;
  icon: string;
  script: string;
  require_confirmation: boolean;
  stream_output: boolean;
  timeout_seconds?: number;
}

export interface CommandsResponse {
  version: string;
  auth_token_env_var: string;
  commands: Command[];
}

export interface StreamChunkEvent {
  event: "stream_chunk";
  execution_id: string;
  timestamp: string;
  stream: "stdout" | "stderr";
  chunk: string;
}

export interface ExecutionFinishedEvent {
  event: "execution_finished";
  execution_id: string;
  timestamp: string;
  exit_code: number;
  success: boolean;
}
