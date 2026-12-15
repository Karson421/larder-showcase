namespace Overcooked.API.Models;

public class UserDietaryPreference
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required Guid UserId { get; set; }
    public required int DietaryPreferenceId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public virtual User User { get; set; } = null!;
    public virtual DietaryPreference DietaryPreference { get; set; } = null!;
}
