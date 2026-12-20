class ProteinList:
    def __init__(self):
        self.proteins = []
    def add(self, protein):
        self.proteins.append(protein)
    def get(self, name):
        return next((protein for protein in self.proteins if protein.name_protein == name), None)

class Protein:

    def __init__(self, sample_weight, sample_weight_protein, total_weight, price_total, name_protein):
        self.sample_weight = sample_weight
        self.sample_weight_protein = sample_weight_protein
        self.total_weight = total_weight
        self.price_total = price_total
        self.name_protein = name_protein

    @property
    def price_per_gram(self):
        """Preço por grama de proteína do produto.

        A amostra informa quantos gramas de proteína existem em uma porção.
        O total de proteína do produto é essa quantidade multiplicada pelo
        número de porções que cabem no peso total.
        """
        portions = self.total_weight / self.sample_weight
        total_protein = portions * self.sample_weight_protein
        price_per_gram = self.price_total / total_protein

        return price_per_gram

    def __str__(self):
        return f"O preço da proteína do {self.name_protein} está custando R$ {self.price_per_gram} por grama"




# if __name__ == "__main__":
#     sample_weight = 30
#     sample_weight_protein = 30
#     total_weight = 30
#     price_total = 90

#     price_per_gram = calc_price_protein(
#         sample_weight, sample_weight_protein, total_weight, price_total
#     )
#     print(f"O preço da proteína está custando R$ {price_per_gram} por grama")
