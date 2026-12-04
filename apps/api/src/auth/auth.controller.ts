import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import { AuthUser, JwtAuthGuard } from "./jwt-auth.guard";
import { AuthService } from "./auth.service";

type LoginBody = {
  employeeCode?: string;
  pin?: string;
  deviceLabel?: string;
};

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("login")
  login(@Body() body: LoginBody) {
    return this.auth.login(
      body.employeeCode ?? "",
      body.pin ?? "",
      body.deviceLabel,
    );
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  me(@Req() request: { user: AuthUser }) {
    return this.auth.session(request.user.sub);
  }
}
