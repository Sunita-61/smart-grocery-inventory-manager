import {
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { NotificationsService } from './notifications.service';

@Controller('households/:householdId/notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  list(
    @Param('householdId') householdId: string,
    @CurrentUser() user: AuthUser,
    @Query('unreadOnly') unreadOnly?: string,
  ) {
    return this.notificationsService.list(
      householdId,
      user.userId,
      unreadOnly === 'true',
    );
  }

  @Post('sync')
  syncAlerts(
    @Param('householdId') householdId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.notificationsService.syncAlerts(householdId, user.userId);
  }

  @Patch('read-all')
  markAllRead(
    @Param('householdId') householdId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.notificationsService.markAllRead(householdId, user.userId);
  }

  @Patch(':notificationId/read')
  markRead(
    @Param('householdId') householdId: string,
    @Param('notificationId') notificationId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.notificationsService.markRead(
      householdId,
      notificationId,
      user.userId,
    );
  }
}
