// ============================================
// WORKFLOW QUERIES
// ============================================

export const GET_ALL_WORKFLOWS = `
  query GetAllWorkflows($userId: UUID!) {
    workflowsCollection(
      filter: { user_id: { eq: $userId } }
      orderBy: { created_at: DescNullsLast }
    ) {
      edges {
        node {
          id
          name
          description
          status
          trigger_type
          config
          pipedream_workflow_id
          created_at
          updated_at
          user_id
          metadata
          workflow_stepsCollection {
            edges {
              node {
                id
                step_order
                step_type
                step_name
                config
              }
            }
          }
          pipedream_integrationsCollection {
            edges {
              node {
                id
                pipedream_workflow_id
                webhook_url
                api_endpoint
                is_active
                last_sync_at
                config
              }
            }
          }
        }
      }
    }
  }
`

export const GET_WORKFLOW_BY_ID = `
  query GetWorkflowById($id: UUID!) {
    workflowsCollection(filter: { id: { eq: $id } }) {
      edges {
        node {
          id
          name
          description
          status
          trigger_type
          config
          pipedream_workflow_id
          created_at
          updated_at
          user_id
          metadata
          workflow_stepsCollection(orderBy: { step_order: AscNullsLast }) {
            edges {
              node {
                id
                step_order
                step_type
                step_name
                config
                created_at
                updated_at
              }
            }
          }
          pipedream_integrationsCollection {
            edges {
              node {
                id
                pipedream_workflow_id
                webhook_url
                api_endpoint
                is_active
                last_sync_at
                config
                metadata
              }
            }
          }
        }
      }
    }
  }
`

export const CREATE_WORKFLOW = `
  mutation CreateWorkflow(
    $name: String!
    $description: String
    $status: String
    $trigger_type: String
    $config: JSON
    $pipedream_workflow_id: String
    $user_id: UUID!
    $metadata: JSON
  ) {
    insertIntoworkflowsCollection(
      objects: [{
        name: $name
        description: $description
        status: $status
        trigger_type: $trigger_type
        config: $config
        pipedream_workflow_id: $pipedream_workflow_id
        user_id: $user_id
        metadata: $metadata
      }]
    ) {
      records {
        id
        name
        description
        status
        trigger_type
        config
        pipedream_workflow_id
        created_at
        updated_at
        user_id
        metadata
      }
    }
  }
`

export const UPDATE_WORKFLOW = `
  mutation UpdateWorkflow(
    $id: UUID!
    $name: String
    $description: String
    $status: String
    $trigger_type: String
    $config: JSON
    $pipedream_workflow_id: String
    $metadata: JSON
  ) {
    updateworkflowsCollection(
      filter: { id: { eq: $id } }
      set: {
        name: $name
        description: $description
        status: $status
        trigger_type: $trigger_type
        config: $config
        pipedream_workflow_id: $pipedream_workflow_id
        metadata: $metadata
      }
    ) {
      records {
        id
        name
        description
        status
        trigger_type
        config
        pipedream_workflow_id
        created_at
        updated_at
        user_id
        metadata
      }
    }
  }
`

export const DELETE_WORKFLOW = `
  mutation DeleteWorkflow($id: UUID!) {
    deleteFromworkflowsCollection(filter: { id: { eq: $id } }) {
      records {
        id
      }
    }
  }
`

// ============================================
// WORKFLOW EXECUTION QUERIES
// ============================================

export const GET_WORKFLOW_EXECUTIONS = `
  query GetWorkflowExecutions($workflowId: UUID!) {
    workflow_executionsCollection(
      filter: { workflow_id: { eq: $workflowId } }
      orderBy: { started_at: DescNullsLast }
    ) {
      edges {
        node {
          id
          workflow_id
          status
          started_at
          completed_at
          error_message
          input_data
          output_data
          execution_logs
          pipedream_execution_id
          metadata
        }
      }
    }
  }
`

export const CREATE_EXECUTION = `
  mutation CreateExecution(
    $workflow_id: UUID!
    $status: String
    $input_data: JSON
    $pipedream_execution_id: String
    $metadata: JSON
  ) {
    insertIntoworkflow_executionsCollection(
      objects: [{
        workflow_id: $workflow_id
        status: $status
        input_data: $input_data
        pipedream_execution_id: $pipedream_execution_id
        metadata: $metadata
      }]
    ) {
      records {
        id
        workflow_id
        status
        started_at
        completed_at
        error_message
        input_data
        output_data
        execution_logs
        pipedream_execution_id
        metadata
      }
    }
  }
`

export const UPDATE_EXECUTION_STATUS = `
  mutation UpdateExecutionStatus(
    $id: UUID!
    $status: String!
    $completed_at: Datetime
    $error_message: String
    $output_data: JSON
    $execution_logs: JSON
  ) {
    updateworkflow_executionsCollection(
      filter: { id: { eq: $id } }
      set: {
        status: $status
        completed_at: $completed_at
        error_message: $error_message
        output_data: $output_data
        execution_logs: $execution_logs
      }
    ) {
      records {
        id
        workflow_id
        status
        started_at
        completed_at
        error_message
        input_data
        output_data
        execution_logs
        pipedream_execution_id
        metadata
      }
    }
  }
`

// ============================================
// CONTENT QUERIES
// ============================================

export const GET_ALL_CONTENT = `
  query GetAllContent(
    $userId: UUID!
    $contentType: String
    $workflowId: UUID
  ) {
    contentCollection(
      filter: {
        user_id: { eq: $userId }
        content_type: { eq: $contentType }
        workflow_id: { eq: $workflowId }
      }
      orderBy: { created_at: DescNullsLast }
    ) {
      edges {
        node {
          id
          title
          content_type
          body
          rich_content
          workflow_id
          tags
          version
          is_published
          created_at
          updated_at
          user_id
          metadata
        }
      }
    }
  }
`

export const CREATE_CONTENT = `
  mutation CreateContent(
    $title: String!
    $content_type: String
    $body: String
    $rich_content: JSON
    $workflow_id: UUID
    $tags: [String]
    $version: Int
    $is_published: Boolean
    $user_id: UUID!
    $metadata: JSON
  ) {
    insertIntocontentCollection(
      objects: [{
        title: $title
        content_type: $content_type
        body: $body
        rich_content: $rich_content
        workflow_id: $workflow_id
        tags: $tags
        version: $version
        is_published: $is_published
        user_id: $user_id
        metadata: $metadata
      }]
    ) {
      records {
        id
        title
        content_type
        body
        rich_content
        workflow_id
        tags
        version
        is_published
        created_at
        updated_at
        user_id
        metadata
      }
    }
  }
`

export const UPDATE_CONTENT = `
  mutation UpdateContent(
    $id: UUID!
    $title: String
    $content_type: String
    $body: String
    $rich_content: JSON
    $workflow_id: UUID
    $tags: [String]
    $version: Int
    $is_published: Boolean
    $metadata: JSON
  ) {
    updatecontentCollection(
      filter: { id: { eq: $id } }
      set: {
        title: $title
        content_type: $content_type
        body: $body
        rich_content: $rich_content
        workflow_id: $workflow_id
        tags: $tags
        version: $version
        is_published: $is_published
        metadata: $metadata
      }
    ) {
      records {
        id
        title
        content_type
        body
        rich_content
        workflow_id
        tags
        version
        is_published
        created_at
        updated_at
        user_id
        metadata
      }
    }
  }
`

export const DELETE_CONTENT = `
  mutation DeleteContent($id: UUID!) {
    deleteFromcontentCollection(filter: { id: { eq: $id } }) {
      records {
        id
      }
    }
  }
`

// ============================================
// PIPEDREAM INTEGRATION QUERIES
// ============================================

export const GET_PIPEDREAM_INTEGRATION = `
  query GetPipedreamIntegration($workflowId: UUID!) {
    pipedream_integrationsCollection(
      filter: { workflow_id: { eq: $workflowId } }
    ) {
      edges {
        node {
          id
          workflow_id
          pipedream_workflow_id
          webhook_url
          api_endpoint
          config
          is_active
          last_sync_at
          created_at
          updated_at
          metadata
        }
      }
    }
  }
`

export const CREATE_PIPEDREAM_INTEGRATION = `
  mutation CreatePipedreamIntegration(
    $workflow_id: UUID!
    $pipedream_workflow_id: String!
    $webhook_url: String
    $api_endpoint: String
    $config: JSON
    $is_active: Boolean
    $metadata: JSON
  ) {
    insertIntopipedream_integrationsCollection(
      objects: [{
        workflow_id: $workflow_id
        pipedream_workflow_id: $pipedream_workflow_id
        webhook_url: $webhook_url
        api_endpoint: $api_endpoint
        config: $config
        is_active: $is_active
        metadata: $metadata
      }]
    ) {
      records {
        id
        workflow_id
        pipedream_workflow_id
        webhook_url
        api_endpoint
        config
        is_active
        last_sync_at
        created_at
        updated_at
        metadata
      }
    }
  }
`

export const UPDATE_PIPEDREAM_SYNC = `
  mutation UpdatePipedreamSync($id: UUID!, $last_sync_at: Datetime!) {
    updatepipedream_integrationsCollection(
      filter: { id: { eq: $id } }
      set: { last_sync_at: $last_sync_at }
    ) {
      records {
        id
        last_sync_at
      }
    }
  }
`

export const TOGGLE_PIPEDREAM_ACTIVE = `
  mutation TogglePipedreamActive($id: UUID!, $is_active: Boolean!) {
    updatepipedream_integrationsCollection(
      filter: { id: { eq: $id } }
      set: { is_active: $is_active }
    ) {
      records {
        id
        is_active
      }
    }
  }
`

// ============================================
// WORKFLOW STEPS QUERIES
// ============================================

export const CREATE_WORKFLOW_STEP = `
  mutation CreateWorkflowStep(
    $workflow_id: UUID!
    $step_order: Int!
    $step_type: String
    $step_name: String!
    $config: JSON
  ) {
    insertIntoworkflow_stepsCollection(
      objects: [{
        workflow_id: $workflow_id
        step_order: $step_order
        step_type: $step_type
        step_name: $step_name
        config: $config
      }]
    ) {
      records {
        id
        workflow_id
        step_order
        step_type
        step_name
        config
        created_at
        updated_at
      }
    }
  }
`

export const UPDATE_WORKFLOW_STEP = `
  mutation UpdateWorkflowStep(
    $id: UUID!
    $step_order: Int
    $step_type: String
    $step_name: String
    $config: JSON
  ) {
    updateworkflow_stepsCollection(
      filter: { id: { eq: $id } }
      set: {
        step_order: $step_order
        step_type: $step_type
        step_name: $step_name
        config: $config
      }
    ) {
      records {
        id
        workflow_id
        step_order
        step_type
        step_name
        config
        created_at
        updated_at
      }
    }
  }
`

export const DELETE_WORKFLOW_STEP = `
  mutation DeleteWorkflowStep($id: UUID!) {
    deleteFromworkflow_stepsCollection(filter: { id: { eq: $id } }) {
      records {
        id
      }
    }
  }
`
