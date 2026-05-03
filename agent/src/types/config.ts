export interface MandatCLICommand {
  id: string;
  name: string;
  icon: string;
  script: string;
  require_confirmation: boolean;
  stream_output: boolean;
  timeout_seconds?: number;
}

export interface MandatCLIConfig {
  version: string;
  auth_token_env_var: string;
  commands: MandatCLICommand[];
}
