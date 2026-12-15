using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ServicioSocialITESRC.Migrations
{
    /// <inheritdoc />
    public partial class WebPushYFechasDocumentos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "notificacion");

            migrationBuilder.DropIndex(
                name: "FirebaseInstallationId",
                table: "dispositivonotificacion");

            migrationBuilder.DropColumn(
                name: "FirebaseInstallationId",
                table: "dispositivonotificacion");

            // Firebase Installation IDs cannot be converted to Web Push subscriptions.
            // Remove those obsolete registrations before adding required Web Push keys.
            migrationBuilder.Sql("DELETE FROM dispositivonotificacion;");

            migrationBuilder.RenameIndex(
                name: "IdTramite31",
                table: "reporte",
                newName: "IdTramite3");

            migrationBuilder.AddColumn<DateTime>(
                name: "FechaEnvioUtc",
                table: "solicitudserviciosocial",
                type: "datetime",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "FechaRevisionUtc",
                table: "solicitudserviciosocial",
                type: "datetime",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "FechaEnvioUtc",
                table: "reporte",
                type: "datetime",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "FechaRevisionUtc",
                table: "reporte",
                type: "datetime",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Auth",
                table: "dispositivonotificacion",
                type: "varchar(128)",
                maxLength: 128,
                nullable: false,
                collation: "utf8mb4_0900_ai_ci")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "Endpoint",
                table: "dispositivonotificacion",
                type: "varchar(2048)",
                maxLength: 2048,
                nullable: false,
                collation: "utf8mb4_0900_ai_ci")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "EndpointHash",
                table: "dispositivonotificacion",
                type: "char(64)",
                fixedLength: true,
                maxLength: 64,
                nullable: false,
                collation: "utf8mb4_0900_ai_ci")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "P256dh",
                table: "dispositivonotificacion",
                type: "varchar(256)",
                maxLength: 256,
                nullable: false,
                collation: "utf8mb4_0900_ai_ci")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<DateTime>(
                name: "FechaEnvioUtc",
                table: "cartaterminacion",
                type: "datetime",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "FechaRevisionUtc",
                table: "cartaterminacion",
                type: "datetime",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "FechaEnvioUtc",
                table: "cartapresentacion",
                type: "datetime",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "FechaRevisionUtc",
                table: "cartapresentacion",
                type: "datetime",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "FechaEnvioUtc",
                table: "cartacompromiso",
                type: "datetime",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "FechaRevisionUtc",
                table: "cartacompromiso",
                type: "datetime",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "EndpointHash",
                table: "dispositivonotificacion",
                column: "EndpointHash",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "EndpointHash",
                table: "dispositivonotificacion");

            migrationBuilder.DropColumn(
                name: "FechaEnvioUtc",
                table: "solicitudserviciosocial");

            migrationBuilder.DropColumn(
                name: "FechaRevisionUtc",
                table: "solicitudserviciosocial");

            migrationBuilder.DropColumn(
                name: "FechaEnvioUtc",
                table: "reporte");

            migrationBuilder.DropColumn(
                name: "FechaRevisionUtc",
                table: "reporte");

            migrationBuilder.DropColumn(
                name: "Auth",
                table: "dispositivonotificacion");

            migrationBuilder.DropColumn(
                name: "Endpoint",
                table: "dispositivonotificacion");

            migrationBuilder.DropColumn(
                name: "EndpointHash",
                table: "dispositivonotificacion");

            migrationBuilder.DropColumn(
                name: "P256dh",
                table: "dispositivonotificacion");

            migrationBuilder.DropColumn(
                name: "FechaEnvioUtc",
                table: "cartaterminacion");

            migrationBuilder.DropColumn(
                name: "FechaRevisionUtc",
                table: "cartaterminacion");

            migrationBuilder.DropColumn(
                name: "FechaEnvioUtc",
                table: "cartapresentacion");

            migrationBuilder.DropColumn(
                name: "FechaRevisionUtc",
                table: "cartapresentacion");

            migrationBuilder.DropColumn(
                name: "FechaEnvioUtc",
                table: "cartacompromiso");

            migrationBuilder.DropColumn(
                name: "FechaRevisionUtc",
                table: "cartacompromiso");

            migrationBuilder.RenameIndex(
                name: "IdTramite3",
                table: "reporte",
                newName: "IdTramite31");

            migrationBuilder.AddColumn<string>(
                name: "FirebaseInstallationId",
                table: "dispositivonotificacion",
                type: "varchar(128)",
                maxLength: 128,
                nullable: true,
                collation: "utf8mb4_0900_ai_ci")
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "notificacion",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    IdAlumno = table.Column<int>(type: "int", nullable: false),
                    IdTramite = table.Column<int>(type: "int", nullable: true),
                    Contenido = table.Column<string>(type: "varchar(500)", maxLength: 500, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    EntidadId = table.Column<int>(type: "int", nullable: true),
                    EntidadTipo = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: true, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    FechaCreacionUtc = table.Column<DateTime>(type: "datetime", nullable: false),
                    Leida = table.Column<bool>(type: "tinyint(1)", nullable: false),
                    Tipo = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Titulo = table.Column<string>(type: "varchar(150)", maxLength: 150, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    UrlDestino = table.Column<string>(type: "varchar(500)", maxLength: 500, nullable: true, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PRIMARY", x => x.Id);
                    table.ForeignKey(
                        name: "notificacion_ibfk_1",
                        column: x => x.IdAlumno,
                        principalTable: "alumno",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "notificacion_ibfk_2",
                        column: x => x.IdTramite,
                        principalTable: "tramite",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                })
                .Annotation("MySql:CharSet", "utf8mb4")
                .Annotation("Relational:Collation", "utf8mb4_0900_ai_ci");

            migrationBuilder.CreateIndex(
                name: "FirebaseInstallationId",
                table: "dispositivonotificacion",
                column: "FirebaseInstallationId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IdAlumno2",
                table: "notificacion",
                column: "IdAlumno");

            migrationBuilder.CreateIndex(
                name: "IdTramite3",
                table: "notificacion",
                column: "IdTramite");

            migrationBuilder.CreateIndex(
                name: "idx_notificacion_alumno_leida_fecha",
                table: "notificacion",
                columns: new[] { "IdAlumno", "Leida", "FechaCreacionUtc" });
        }
    }
}
