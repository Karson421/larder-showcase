namespace Overcooked.API.Models;

public class SyncQueue
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public required string TableName { get; set; }
    public required string RowId { get; set; }
    public required string OperationType { get; set; } // INSERT, UPDATE, DELETE
    public string? Payload { get; set; } // JSON string
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
    public int SyncStatus { get; set; } = 0; // 0=pending, 1=synced
}

