using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Google.Apis.Auth;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Microsoft.IdentityModel.Tokens;
using Overcooked.API.Data;
using Overcooked.API.Dtos.Requests;
using Overcooked.API.Dtos.Responses;
using Overcooked.API.Models;
using Microsoft.EntityFrameworkCore;

namespace Overcooked.API.Controllers;

[Route("api/[controller]")]
public class AuthController : BaseController
{
    private readonly ApplicationDbContext _db;
    private readonly IConfiguration _configuration;
    private readonly ILogger<AuthController> _logger;
    private readonly SymmetricSecurityKey _signingKey;
    private readonly string _issuer;
    private readonly string _audience;
    private readonly string[] _googleAudiences;

    public AuthController(
        ApplicationDbContext db,
        IConfiguration configuration,
        ILogger<AuthController> logger)
    {
        _db = db;
        _configuration = configuration;
        _logger = logger;

        var key = _configuration["Jwt:Key"];
        if (string.IsNullOrWhiteSpace(key))
        {
            throw new InvalidOperationException("Jwt:Key configuration is required.");
        }

        _signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key));
        _issuer = _configuration["Jwt:Issuer"] ?? "overcooked-api";
        _audience = _configuration["Jwt:Audience"] ?? "overcooked-api";
        var googleAudiences = new[]
        {
            _configuration["GoogleAuth:WebClientId"],
            _configuration["GoogleAuth:AndroidClientId"],
            _configuration["GoogleAuth:IosClientId"],
        };
        _googleAudiences = googleAudiences
            .OfType<string>().Where(id => !string.IsNullOrWhiteSpace(id))
            .ToArray();
    }

    [HttpPost("google")]
    public async Task<IActionResult> LoginWithGoogle([FromBody] GoogleLoginRequest request)
    {
        if (string.IsNullOrWhiteSpace(request?.IdToken))
        {
            return BadRequest400("缺少 Google idToken");
        }

        if (_googleAudiences.Length == 0)
        {
            _logger.LogError("GoogleAuth ClientId 尚未在設定中設定");
            return InternalServerError500("Google OAuth 尚未初始化");
        }

        GoogleJsonWebSignature.Payload payload;
        try
        {
            payload = await GoogleJsonWebSignature.ValidateAsync(request.IdToken, new GoogleJsonWebSignature.ValidationSettings
            {
                Audience = _googleAudiences,
            });
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Google idToken 驗證失敗");
            return Unauthorized401("無效的 Google idToken");
        }

        if (string.IsNullOrWhiteSpace(payload.Subject) || string.IsNullOrWhiteSpace(payload.Email))
        {
            return BadRequest400("Google payload 缺少必要資訊");
        }

        var googleId = payload.Subject;
        var user = await _db.Users.FirstOrDefaultAsync(u => u.GoogleIdentifier == googleId);
        if (user == null)
        {
            user = await _db.Users.FirstOrDefaultAsync(u => u.Email == payload.Email);
        }

        var isNewUser = false;
        if (user == null)
        {
            user = new User
            {
                Email = payload.Email,
                Name = payload.Name,
                GoogleIdentifier = googleId,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            };
            _db.Users.Add(user);
            isNewUser = true;
        }
        else
        {
            if (string.IsNullOrWhiteSpace(user.GoogleIdentifier))
            {
                user.GoogleIdentifier = googleId;
            }

            if (string.IsNullOrWhiteSpace(user.Name) && !string.IsNullOrWhiteSpace(payload.Name))
            {
                user.Name = payload.Name;
            }

            if (string.IsNullOrWhiteSpace(user.Email) && !string.IsNullOrWhiteSpace(payload.Email))
            {
                user.Email = payload.Email;
            }

            isNewUser = string.IsNullOrWhiteSpace(user.Name) ||
                        !user.HeightCm.HasValue ||
                        !user.WeightKg.HasValue;

            user.UpdatedAt = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync();

        var token = CreateToken(user);

        var response = new GoogleLoginResponse
        {
            UserId = user.Id.ToString(),
            Token = token,
            GoogleIdentifier = user.GoogleIdentifier,
            Email = user.Email,
            Name = user.Name,
            IsNewUser = isNewUser,
        };

        return Ok200(response, "Google 登入成功");
    }

    private string CreateToken(User user)
    {
        var claims = new List<Claim>
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(ClaimTypes.Name, user.Name ?? string.Empty),
        };

        var expirationMinutes = int.TryParse(_configuration["Jwt:ExpirationMinutes"], out var minutes)
            ? minutes
            : 240;

        var credentials = new SigningCredentials(_signingKey, SecurityAlgorithms.HmacSha256);
        var jwt = new JwtSecurityToken(
            issuer: _issuer,
            audience: _audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(expirationMinutes),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(jwt);
    }
}
