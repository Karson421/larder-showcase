namespace Overcooked.API.Models;

public class UserAllergy
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required Guid UserId { get; set; }
    public required int AllergyId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public virtual User User { get; set; } = null!;
    public virtual Allergy Allergy { get; set; } = null!;
}
