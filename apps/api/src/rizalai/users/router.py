from fastapi import APIRouter

from rizalai.auth.deps import CurrentUser
from rizalai.contracts.user import UserOut
from rizalai.progress.rules import MAX_HEARTS

router = APIRouter(tags=["users"])


@router.get("/me", response_model=UserOut)
async def me(user: CurrentUser) -> UserOut:
    return UserOut.model_validate(user).model_copy(update={"hearts": MAX_HEARTS})
