import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CreateRecipeDto } from './dto/recipe.dto';
import { RecipesService } from './recipes.service';

@Controller('households/:householdId/recipes')
@UseGuards(JwtAuthGuard)
export class RecipesController {
  constructor(private readonly recipesService: RecipesService) {}

  @Get()
  findAll(
    @Param('householdId') householdId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.recipesService.findAll(householdId, user.userId);
  }

  @Post()
  create(
    @Param('householdId') householdId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateRecipeDto,
  ) {
    return this.recipesService.create(householdId, user.userId, dto);
  }

  @Post(':recipeId/add-missing/:listId')
  addMissing(
    @Param('householdId') householdId: string,
    @Param('recipeId') recipeId: string,
    @Param('listId') listId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.recipesService.addMissingToGroceryList(
      householdId,
      recipeId,
      listId,
      user.userId,
    );
  }

  @Delete(':recipeId')
  remove(
    @Param('householdId') householdId: string,
    @Param('recipeId') recipeId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.recipesService.remove(householdId, recipeId, user.userId);
  }
}
