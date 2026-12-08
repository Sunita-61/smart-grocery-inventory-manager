import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import {
  AddMemberDto,
  CreateHouseholdDto,
  JoinHouseholdDto,
  UpdateHouseholdDto,
  UpdateMemberRoleDto,
} from './dto/household.dto';
import { HouseholdsService } from './households.service';

@Controller('households')
@UseGuards(JwtAuthGuard)
export class HouseholdsController {
  constructor(private readonly householdsService: HouseholdsService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateHouseholdDto) {
    return this.householdsService.create(user.userId, dto);
  }

  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.householdsService.findAllForUser(user.userId);
  }

  @Post('join')
  join(@CurrentUser() user: AuthUser, @Body() dto: JoinHouseholdDto) {
    return this.householdsService.joinByCode(user.userId, dto);
  }

  @Get(':householdId')
  findOne(
    @Param('householdId') householdId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.householdsService.findOne(householdId, user.userId);
  }

  @Patch(':householdId')
  update(
    @Param('householdId') householdId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateHouseholdDto,
  ) {
    return this.householdsService.update(householdId, user.userId, dto);
  }

  @Post(':householdId/members')
  addMember(
    @Param('householdId') householdId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: AddMemberDto,
  ) {
    return this.householdsService.addMember(householdId, user.userId, dto);
  }

  @Patch(':householdId/members/:memberId')
  updateMemberRole(
    @Param('householdId') householdId: string,
    @Param('memberId') memberId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.householdsService.updateMemberRole(
      householdId,
      memberId,
      user.userId,
      dto,
    );
  }

  @Delete(':householdId/members/:memberId')
  removeMember(
    @Param('householdId') householdId: string,
    @Param('memberId') memberId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.householdsService.removeMember(
      householdId,
      memberId,
      user.userId,
    );
  }
}
