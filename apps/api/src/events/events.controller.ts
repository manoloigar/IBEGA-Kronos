import { Body, Controller, Post, Req, UseGuards } from "@nestjs/common";
import { AuthUser, JwtAuthGuard } from "../auth/jwt-auth.guard";
import { EventsService } from "./events.service";

type EventBody = {
  id?: string;
  type?: string;
  deviceTime?: string;
  deviceLabel?: string;
};

@Controller("events")
@UseGuards(JwtAuthGuard)
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Post()
  create(@Req() request: { user: AuthUser }, @Body() body: EventBody) {
    return this.events.create({
      relationId: request.user.sub,
      id: body.id ?? "",
      type: body.type ?? "",
      deviceTime: body.deviceTime ?? "",
      deviceLabel: body.deviceLabel,
    });
  }
}
