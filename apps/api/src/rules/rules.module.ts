import { Module } from "@nestjs/common";
import { AuthGuardModule } from "../auth/auth-guard.module";
import { RulesController } from "./rules.controller";
import { RulesService } from "./rules.service";

@Module({
  imports: [AuthGuardModule],
  controllers: [RulesController],
  providers: [RulesService],
  exports: [RulesService],
})
export class RulesModule {}
