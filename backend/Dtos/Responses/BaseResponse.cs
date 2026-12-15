namespace Overcooked.API.Dtos.Responses;

/// <summary>
/// 响应DTO基类
/// </summary>
public abstract class BaseResponse
{
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
}

