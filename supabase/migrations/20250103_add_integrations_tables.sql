-- Create integrations table to store connected app accounts
CREATE TABLE IF NOT EXISTS integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  app_id TEXT NOT NULL,
  app_name TEXT NOT NULL,
  account_id TEXT NOT NULL,
  account_data JSONB DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'disconnected', 'error')),
  connected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  disconnected_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, app_id, account_id)
);

-- Create app_configurations table to store enabled actions/triggers per integration
CREATE TABLE IF NOT EXISTS app_configurations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id UUID NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  configuration_type TEXT NOT NULL CHECK (configuration_type IN ('action', 'trigger')),
  config_key TEXT NOT NULL, -- The action/trigger key from Pipedream
  config_name TEXT NOT NULL, -- Human-readable name
  config_data JSONB DEFAULT '{}'::jsonb, -- Full action/trigger metadata from Pipedream
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(integration_id, configuration_type, config_key)
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_integrations_user_id ON integrations(user_id);
CREATE INDEX IF NOT EXISTS idx_integrations_workspace_id ON integrations(workspace_id);
CREATE INDEX IF NOT EXISTS idx_integrations_app_id ON integrations(app_id);
CREATE INDEX IF NOT EXISTS idx_integrations_status ON integrations(status);
CREATE INDEX IF NOT EXISTS idx_app_configurations_integration_id ON app_configurations(integration_id);
CREATE INDEX IF NOT EXISTS idx_app_configurations_type ON app_configurations(configuration_type);
CREATE INDEX IF NOT EXISTS idx_app_configurations_enabled ON app_configurations(is_enabled);

-- Add RLS policies for integrations
ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own integrations"
  ON integrations FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own integrations"
  ON integrations FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own integrations"
  ON integrations FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own integrations"
  ON integrations FOR DELETE
  USING (auth.uid() = user_id);

-- Add RLS policies for app_configurations
ALTER TABLE app_configurations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own app configurations"
  ON app_configurations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM integrations
      WHERE integrations.id = app_configurations.integration_id
      AND integrations.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert their own app configurations"
  ON app_configurations FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM integrations
      WHERE integrations.id = app_configurations.integration_id
      AND integrations.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update their own app configurations"
  ON app_configurations FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM integrations
      WHERE integrations.id = app_configurations.integration_id
      AND integrations.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete their own app configurations"
  ON app_configurations FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM integrations
      WHERE integrations.id = app_configurations.integration_id
      AND integrations.user_id = auth.uid()
    )
  );

-- Create trigger to update updated_at on integrations
CREATE OR REPLACE FUNCTION update_integrations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_integrations_updated_at_trigger
  BEFORE UPDATE ON integrations
  FOR EACH ROW
  EXECUTE FUNCTION update_integrations_updated_at();

-- Create trigger to update updated_at on app_configurations
CREATE OR REPLACE FUNCTION update_app_configurations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_app_configurations_updated_at_trigger
  BEFORE UPDATE ON app_configurations
  FOR EACH ROW
  EXECUTE FUNCTION update_app_configurations_updated_at();
