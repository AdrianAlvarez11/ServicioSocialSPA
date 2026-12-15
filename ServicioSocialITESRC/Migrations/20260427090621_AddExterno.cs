using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ServicioSocialITESRC.Migrations
{
    /// <inheritdoc />
    public partial class AddExterno : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "NombreDependencia",
                table: "solicitudserviciosocial",
                type: "longtext",
                nullable: true,
                collation: "utf8mb4_0900_ai_ci")
                .Annotation("MySql:CharSet", "utf8mb4");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "NombreDependencia",
                table: "solicitudserviciosocial");
        }
    }
}
