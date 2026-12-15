namespace Overcooked.API.Dtos.Responses;

/// <summary>
/// 标准 API 响应包装类
/// 统一的响应格式，便于前端处理
/// </summary>
/// <typeparam name="T">数据类型</typeparam>
public class ApiResponse<T>
{
    /// <summary>
    /// 是否成功
    /// </summary>
    public bool Success { get; set; }

    /// <summary>
    /// 响应消息
    /// </summary>
    public string? Message { get; set; }

    /// <summary>
    /// 响应数据
    /// </summary>
    public T? Data { get; set; }

    /// <summary>
    /// 错误详情列表（仅在失败时有值）
    /// </summary>
    public List<string>? Errors { get; set; }

    /// <summary>
    /// 时间戳（UTC）
    /// </summary>
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;

    /// <summary>
    /// HTTP 状态码（可选，用于调试）
    /// </summary>
    public int? StatusCode { get; set; }

    /// <summary>
    /// 创建成功响应
    /// </summary>
    public static ApiResponse<T> SuccessResponse(T data, string? message = null, int? statusCode = null)
    {
        return new ApiResponse<T>
        {
            Success = true,
            Data = data,
            Message = message ?? "操作成功",
            StatusCode = statusCode
        };
    }

    /// <summary>
    /// 创建错误响应
    /// </summary>
    public static ApiResponse<T> ErrorResponse(string message, List<string>? errors = null, int? statusCode = null)
    {
        return new ApiResponse<T>
        {
            Success = false,
            Message = message,
            Errors = errors,
            StatusCode = statusCode
        };
    }
}

