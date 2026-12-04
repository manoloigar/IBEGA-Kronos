import { Body, Controller, Get, Post, Req, UseGuards } from "@nestjs/common";
import { AGREEMENT_TEXT, AGREEMENT_VERSION } from "@kronos/domain";
import { AuthUser, JwtAuthGuard } from "../auth/jwt-auth.guard";
import { EventsService } from "../events/events.service";

@Controller("agreements")
@UseGuards(JwtAuthGuard)
export class AgreementsController {
  constructor(private readonly events: EventsService) {}

  @Get("current")
  current() {
    return { version: AGREEMENT_VERSION, text: AGREEMENT_TEXT };
  }

  @Post("accept")
  accept(
    @Req() request: { user: AuthUser },
    @Body() body: { deviceLabel?: string },
  ) {
    return this.events.acceptAgreement(request.user.sub, body.deviceLabel);
  }
}
