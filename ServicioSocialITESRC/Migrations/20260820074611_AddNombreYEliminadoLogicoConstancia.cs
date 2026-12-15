using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ServicioSocialITESRC.Migrations
{
    /// <inheritdoc />
    public partial class AddNombreYEliminadoLogicoConstancia : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "Activa",
                table: "constancia",
                type: "tinyint(1)",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<string>(
                name: "NombreDocumento",
                table: "constancia",
                type: "varchar(255)",
                maxLength: 255,
                nullable: false,
                defaultValue: "",
                collation: "utf8mb4_0900_ai_ci")
                .Annotation("MySql:CharSet", "utf8mb4");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Activa",
                table: "constancia");

            migrationBuilder.DropColumn(
                name: "NombreDocumento",
                table: "constancia");
        }
    }
}
