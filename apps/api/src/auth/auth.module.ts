import { Module } from "@nestjs/common";
import { EventsModule } from "../events/events.module";
import { AuthGuardModule } from "./auth-guard.module";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";

@Module({
  imports: [EventsModule, AuthGuardModule],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthGuardModule],
})
export class AuthModule {}
