import { Body, Controller, Get, Post, Query, Req, UseGuards } from "@nestjs/common";
import { AuthUser, JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RulesService } from "./rules.service";

@Controller("rules")
@UseGuards(JwtAuthGuard)
export class RulesController {
  constructor(private readonly rules: RulesService) {}

  @Get()
  list(@Req() request: { user: AuthUser }) {
    return this.rules.list(request.user.companyId);
  }

  @Get("vigente")
  current(
    @Req() request: { user: AuthUser },
    @Query("fecha") fecha?: string,
  ) {
    const isoDate = fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha)
      ? fecha
      : new Date().toISOString().slice(0, 10);
    return this.rules.current(request.user.companyId, isoDate);
  }

  @Post()
  publish(
    @Req() request: { user: AuthUser },
    @Body()
    body: { vigenteDesde?: string; origen?: string; payload?: unknown },
  ) {
    return this.rules.publish(request.user.companyId, request.user.sub, body);
  }
}
