from pydantic import BaseModel, Field
from typing import Optional

class UserCreate(BaseModel):
    username: str = Field(min_length=1, max_length=50)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=6, max_length=72)

class UserUpdate(BaseModel):
    username: Optional[str] = Field(default=None, min_length=1, max_length=50)
    email: Optional[str] = Field(default=None, min_length=3, max_length=254)
    password: Optional[str] = Field(default=None, min_length=6, max_length=72)
    # Foto de perfil em base64. O frontend reduz para 256x256 antes de enviar.
    avatar: Optional[str] = Field(default=None, max_length=400_000)

class UserResponse(BaseModel):
    id: int
    username: str
    email: str
    avatar: Optional[str] = None

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str

# HERANÇA ABSTRATA (Molde base)
class GameBase(BaseModel):
    title: str
    platform: str
    status: str

class GameCreate(GameBase):
    pass

class GameResponse(GameBase):
    id: int
    owner_id: int

    class Config:
        from_attributes = True

class PasswordRecoveryRequest(BaseModel):
    email: str = Field(max_length=254)

class PasswordReset(BaseModel):
    email: str = Field(max_length=254)
    code: str = Field(min_length=1, max_length=10)
    new_password: str = Field(min_length=6, max_length=72)

# ---------------------------------------------------------
# SCHEMAS PARA A BIBLIOTECA (UserGame)
# ---------------------------------------------------------

class UserGameCreate(BaseModel):
    game_id: str = Field(max_length=50)
    titulo: Optional[str] = Field(default=None, max_length=300)
    capa: Optional[str] = Field(default=None, max_length=2000)
    dados_jogo: Optional[str] = Field(default=None, max_length=200_000)
    status_principal: Optional[str] = Field(default="Quero Jogar", max_length=50)
    favorito: Optional[bool] = False
    horas_jogadas: Optional[float] = Field(default=0.0, ge=0.0)
    nota_geral: Optional[float] = None
    comentario: Optional[str] = Field(default=None, max_length=10_000)
    criterios: Optional[str] = Field(default=None, max_length=10_000)
    conquistas: Optional[str] = Field(default=None, max_length=50_000)
    conquistas_personalizadas: Optional[str] = Field(default=None, max_length=50_000)

class UserGameResponse(BaseModel):
    id: int
    user_id: int
    game_id: str
    titulo: Optional[str] = None
    capa: Optional[str] = None
    dados_jogo: Optional[str] = None
    status_principal: str
    favorito: bool
    horas_jogadas: float
    nota_geral: Optional[float]
    comentario: Optional[str]
    criterios: Optional[str]
    conquistas: Optional[str]
    conquistas_personalizadas: Optional[str]

    class Config:
        from_attributes = True

# ---------------------------------------------------------
# SCHEMAS PARA AS LISTAS
# ---------------------------------------------------------

# HERANÇA ABSTRATA (Molde base)
class ListaBase(BaseModel):
    list_id: str = Field(max_length=100)
    nome: str = Field(max_length=300)
    descricao: Optional[str] = Field(default="", max_length=5000)
    jogos: str = Field(default="[]", max_length=500_000)
    criado_em: float

class ListaCreate(ListaBase):
    pass

class ListaResponse(ListaBase):
    id: int
    user_id: int

    class Config:
        from_attributes = True