import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import { AuthUser, JwtAuthGuard } from "../auth/jwt-auth.guard";
import { JornadaService } from "./jornada.service";

@Controller("jornada")
@UseGuards(JwtAuthGuard)
export class JornadaController {
  constructor(private readonly jornada: JornadaService) {}

  @Get("resumen")
  resumen(@Req() request: { user: AuthUser }) {
    return this.jornada.resumen(request.user.sub);
  }
}
