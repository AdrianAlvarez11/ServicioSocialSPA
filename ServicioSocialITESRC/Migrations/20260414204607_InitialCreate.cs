using System;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ServicioSocialITESRC.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterDatabase()
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateTable(
                name: "administrador",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    Correo = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PRIMARY", x => x.Id);
                })
                .Annotation("MySql:CharSet", "utf8mb4")
                .Annotation("Relational:Collation", "utf8mb4_0900_ai_ci");

            migrationBuilder.CreateTable(
                name: "carrera",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    NombreCarrera = table.Column<string>(type: "varchar(100)", maxLength: 100, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    LetraCarrera = table.Column<string>(type: "char(1)", fixedLength: true, maxLength: 1, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Activa = table.Column<bool>(type: "tinyint(1)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PRIMARY", x => x.Id);
                })
                .Annotation("MySql:CharSet", "utf8mb4")
                .Annotation("Relational:Collation", "utf8mb4_0900_ai_ci");

            migrationBuilder.CreateTable(
                name: "constancia",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    Horas = table.Column<int>(type: "int", nullable: false),
                    FechaRegistro = table.Column<DateTime>(type: "datetime", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PRIMARY", x => x.Id);
                })
                .Annotation("MySql:CharSet", "utf8mb4")
                .Annotation("Relational:Collation", "utf8mb4_0900_ai_ci");

            migrationBuilder.CreateTable(
                name: "dependencia",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    Nombre = table.Column<string>(type: "varchar(200)", maxLength: 200, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PRIMARY", x => x.Id);
                })
                .Annotation("MySql:CharSet", "utf8mb4")
                .Annotation("Relational:Collation", "utf8mb4_0900_ai_ci");

            migrationBuilder.CreateTable(
                name: "estados",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    Nombre = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PRIMARY", x => x.Id);
                })
                .Annotation("MySql:CharSet", "utf8mb4")
                .Annotation("Relational:Collation", "utf8mb4_0900_ai_ci");

            migrationBuilder.CreateTable(
                name: "tiposprograma",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    Nombre = table.Column<string>(type: "varchar(50)", maxLength: 50, nullable: true, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PRIMARY", x => x.Id);
                })
                .Annotation("MySql:CharSet", "utf8mb4")
                .Annotation("Relational:Collation", "utf8mb4_0900_ai_ci");

            migrationBuilder.CreateTable(
                name: "alumno",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    NumeroControl = table.Column<string>(type: "char(8)", fixedLength: true, maxLength: 8, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    NombreCompleto = table.Column<string>(type: "varchar(150)", maxLength: 150, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    IdCarrera = table.Column<int>(type: "int", nullable: false),
                    FechaRegistroSistema = table.Column<DateTime>(type: "datetime", nullable: false),
                    TotalHoras = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PRIMARY", x => x.Id);
                    table.ForeignKey(
                        name: "alumno_ibfk_1",
                        column: x => x.IdCarrera,
                        principalTable: "carrera",
                        principalColumn: "Id");
                })
                .Annotation("MySql:CharSet", "utf8mb4")
                .Annotation("Relational:Collation", "utf8mb4_0900_ai_ci");

            migrationBuilder.CreateTable(
                name: "alumnoconstancia",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    IdAlumno = table.Column<int>(type: "int", nullable: false),
                    IdConstancia = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PRIMARY", x => x.Id);
                    table.ForeignKey(
                        name: "alumnoconstancia_ibfk_1",
                        column: x => x.IdAlumno,
                        principalTable: "alumno",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "alumnoconstancia_ibfk_2",
                        column: x => x.IdConstancia,
                        principalTable: "constancia",
                        principalColumn: "Id");
                })
                .Annotation("MySql:CharSet", "utf8mb4")
                .Annotation("Relational:Collation", "utf8mb4_0900_ai_ci");

            migrationBuilder.CreateTable(
                name: "tramite",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    IdAlumno = table.Column<int>(type: "int", nullable: false),
                    FechaInicio = table.Column<DateTime>(type: "datetime", nullable: false),
                    FechaCierre = table.Column<DateTime>(type: "datetime", nullable: true),
                    IdEstado = table.Column<int>(type: "int", nullable: false),
                    TotalHoras = table.Column<int>(type: "int", nullable: true),
                    CalificacionTotal = table.Column<int>(type: "int", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PRIMARY", x => x.Id);
                    table.ForeignKey(
                        name: "tramite_ibfk_1",
                        column: x => x.IdAlumno,
                        principalTable: "alumno",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "tramite_ibfk_2",
                        column: x => x.IdEstado,
                        principalTable: "estados",
                        principalColumn: "Id");
                })
                .Annotation("MySql:CharSet", "utf8mb4")
                .Annotation("Relational:Collation", "utf8mb4_0900_ai_ci");

            migrationBuilder.CreateTable(
                name: "cartacompromiso",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    IdTramite = table.Column<int>(type: "int", nullable: false),
                    IdEstado = table.Column<int>(type: "int", nullable: false),
                    MotivoRechazo = table.Column<string>(type: "varchar(250)", maxLength: 250, nullable: true, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PRIMARY", x => x.Id);
                    table.ForeignKey(
                        name: "cartacompromiso_ibfk_1",
                        column: x => x.IdTramite,
                        principalTable: "tramite",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "cartacompromiso_ibfk_2",
                        column: x => x.IdEstado,
                        principalTable: "estados",
                        principalColumn: "Id");
                })
                .Annotation("MySql:CharSet", "utf8mb4")
                .Annotation("Relational:Collation", "utf8mb4_0900_ai_ci");

            migrationBuilder.CreateTable(
                name: "cartapresentacion",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    IdTramite = table.Column<int>(type: "int", nullable: false),
                    IdEstado = table.Column<int>(type: "int", nullable: false),
                    MotivoRechazo = table.Column<string>(type: "varchar(250)", maxLength: 250, nullable: true, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PRIMARY", x => x.Id);
                    table.ForeignKey(
                        name: "cartapresentacion_ibfk_1",
                        column: x => x.IdTramite,
                        principalTable: "tramite",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "cartapresentacion_ibfk_2",
                        column: x => x.IdEstado,
                        principalTable: "estados",
                        principalColumn: "Id");
                })
                .Annotation("MySql:CharSet", "utf8mb4")
                .Annotation("Relational:Collation", "utf8mb4_0900_ai_ci");

            migrationBuilder.CreateTable(
                name: "cartaterminacion",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    IdTramite = table.Column<int>(type: "int", nullable: false),
                    IdEstado = table.Column<int>(type: "int", nullable: false),
                    MotivoRechazo = table.Column<string>(type: "varchar(250)", maxLength: 250, nullable: true, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PRIMARY", x => x.Id);
                    table.ForeignKey(
                        name: "cartaterminacion_ibfk_1",
                        column: x => x.IdTramite,
                        principalTable: "tramite",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "cartaterminacion_ibfk_2",
                        column: x => x.IdEstado,
                        principalTable: "estados",
                        principalColumn: "Id");
                })
                .Annotation("MySql:CharSet", "utf8mb4")
                .Annotation("Relational:Collation", "utf8mb4_0900_ai_ci");

            migrationBuilder.CreateTable(
                name: "reporte",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    IdTramite = table.Column<int>(type: "int", nullable: false),
                    NumeroReporte = table.Column<int>(type: "int", nullable: false),
                    FechaInicioPeriodo = table.Column<DateOnly>(type: "date", nullable: false),
                    FechaFinPeriodo = table.Column<DateOnly>(type: "date", nullable: false),
                    HorasReportadas = table.Column<int>(type: "int", nullable: false),
                    EvaluacionesJson = table.Column<string>(type: "json", nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Calificacion = table.Column<int>(type: "int", nullable: true),
                    IdEstado = table.Column<int>(type: "int", nullable: false),
                    MotivoRechazo = table.Column<string>(type: "varchar(250)", maxLength: 250, nullable: true, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PRIMARY", x => x.Id);
                    table.ForeignKey(
                        name: "reporte_ibfk_1",
                        column: x => x.IdTramite,
                        principalTable: "tramite",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "reporte_ibfk_2",
                        column: x => x.IdEstado,
                        principalTable: "estados",
                        principalColumn: "Id");
                })
                .Annotation("MySql:CharSet", "utf8mb4")
                .Annotation("Relational:Collation", "utf8mb4_0900_ai_ci");

            migrationBuilder.CreateTable(
                name: "solicitudserviciosocial",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("MySql:ValueGenerationStrategy", MySqlValueGenerationStrategy.IdentityColumn),
                    IdTramite = table.Column<int>(type: "int", nullable: false),
                    Sexo = table.Column<string>(type: "char(1)", fixedLength: true, maxLength: 1, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Domicilio = table.Column<string>(type: "varchar(250)", maxLength: 250, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Telefono = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Periodo = table.Column<string>(type: "varchar(20)", maxLength: 20, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    Semestre = table.Column<int>(type: "int", nullable: false),
                    IdDependencia = table.Column<int>(type: "int", nullable: false),
                    LugarDireccion = table.Column<string>(type: "varchar(250)", maxLength: 250, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    TitularDependencia = table.Column<string>(type: "varchar(150)", maxLength: 150, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    NombrePrograma = table.Column<string>(type: "varchar(200)", maxLength: 200, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    FechaInicioPrograma = table.Column<DateOnly>(type: "date", nullable: false),
                    FechaFinPrograma = table.Column<DateOnly>(type: "date", nullable: false),
                    ProgramaActividades = table.Column<string>(type: "varchar(250)", maxLength: 250, nullable: false, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4"),
                    IdTipoPrograma = table.Column<int>(type: "int", nullable: false),
                    IdEstado = table.Column<int>(type: "int", nullable: false),
                    MotivoRechazo = table.Column<string>(type: "varchar(250)", maxLength: 250, nullable: true, collation: "utf8mb4_0900_ai_ci")
                        .Annotation("MySql:CharSet", "utf8mb4")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PRIMARY", x => x.Id);
                    table.ForeignKey(
                        name: "solicitudserviciosocial_ibfk_1",
                        column: x => x.IdTramite,
                        principalTable: "tramite",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "solicitudserviciosocial_ibfk_2",
                        column: x => x.IdEstado,
                        principalTable: "estados",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "solicitudserviciosocial_ibfk_3",
                        column: x => x.IdDependencia,
                        principalTable: "dependencia",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "solicitudserviciosocial_ibfk_4",
                        column: x => x.IdTipoPrograma,
                        principalTable: "tiposprograma",
                        principalColumn: "Id");
                })
                .Annotation("MySql:CharSet", "utf8mb4")
                .Annotation("Relational:Collation", "utf8mb4_0900_ai_ci");

            migrationBuilder.CreateIndex(
                name: "idx_alumno_carrera",
                table: "alumno",
                column: "IdCarrera");

            migrationBuilder.CreateIndex(
                name: "NumeroControl",
                table: "alumno",
                column: "NumeroControl",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IdAlumno",
                table: "alumnoconstancia",
                column: "IdAlumno");

            migrationBuilder.CreateIndex(
                name: "IdConstancia",
                table: "alumnoconstancia",
                column: "IdConstancia");

            migrationBuilder.CreateIndex(
                name: "LetraCarrera",
                table: "carrera",
                column: "LetraCarrera",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "NombreCarrera",
                table: "carrera",
                column: "NombreCarrera",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IdEstado",
                table: "cartacompromiso",
                column: "IdEstado");

            migrationBuilder.CreateIndex(
                name: "IdTramite",
                table: "cartacompromiso",
                column: "IdTramite",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IdEstado1",
                table: "cartapresentacion",
                column: "IdEstado");

            migrationBuilder.CreateIndex(
                name: "IdTramite1",
                table: "cartapresentacion",
                column: "IdTramite",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IdEstado2",
                table: "cartaterminacion",
                column: "IdEstado");

            migrationBuilder.CreateIndex(
                name: "IdTramite2",
                table: "cartaterminacion",
                column: "IdTramite",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IdTramite3",
                table: "reporte",
                column: "IdTramite");

            migrationBuilder.CreateIndex(
                name: "idx_reporte_estado",
                table: "reporte",
                column: "IdEstado");

            migrationBuilder.CreateIndex(
                name: "IdDependencia",
                table: "solicitudserviciosocial",
                column: "IdDependencia");

            migrationBuilder.CreateIndex(
                name: "IdEstado3",
                table: "solicitudserviciosocial",
                column: "IdEstado");

            migrationBuilder.CreateIndex(
                name: "IdTipoPrograma",
                table: "solicitudserviciosocial",
                column: "IdTipoPrograma");

            migrationBuilder.CreateIndex(
                name: "IdTramite4",
                table: "solicitudserviciosocial",
                column: "IdTramite",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "idx_tramite_alumno",
                table: "tramite",
                column: "IdAlumno");

            migrationBuilder.CreateIndex(
                name: "idx_tramite_estado",
                table: "tramite",
                column: "IdEstado");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "administrador");

            migrationBuilder.DropTable(
                name: "alumnoconstancia");

            migrationBuilder.DropTable(
                name: "cartacompromiso");

            migrationBuilder.DropTable(
                name: "cartapresentacion");

            migrationBuilder.DropTable(
                name: "cartaterminacion");

            migrationBuilder.DropTable(
                name: "reporte");

            migrationBuilder.DropTable(
                name: "solicitudserviciosocial");

            migrationBuilder.DropTable(
                name: "constancia");

            migrationBuilder.DropTable(
                name: "tramite");

            migrationBuilder.DropTable(
                name: "dependencia");

            migrationBuilder.DropTable(
                name: "tiposprograma");

            migrationBuilder.DropTable(
                name: "alumno");

            migrationBuilder.DropTable(
                name: "estados");

            migrationBuilder.DropTable(
                name: "carrera");
        }
    }
}
