namespace Overcooked.API.Dtos.Responses;

public class GoogleLoginResponse
{
    public string UserId { get; set; } = string.Empty;
    public string Token { get; set; } = string.Empty;
    public string? GoogleIdentifier { get; set; }
    public string Email { get; set; } = string.Empty;
    public string? Name { get; set; }
    public bool IsNewUser { get; set; }
}
